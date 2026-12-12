import { randomUUID } from 'node:crypto';
import { mkdir, open, unlink } from 'node:fs/promises';
import path from 'node:path';
import multer from 'multer';
import ApiError from '../utils/ApiError.js';

export const UPLOAD_DIRECTORY = path.resolve(
  process.env.UPLOAD_DIR || path.join(process.cwd(), 'uploads')
);

const extensionsByMimeType = new Map([
  ['image/jpeg', '.jpg'],
  ['image/png', '.png'],
  ['image/webp', '.webp'],
]);

const storage = multer.diskStorage({
  destination(_request, _file, callback) {
    mkdir(UPLOAD_DIRECTORY, { recursive: true }).then(
      () => callback(null, UPLOAD_DIRECTORY),
      callback
    );
  },
  filename(_request, file, callback) {
    callback(null, `${randomUUID()}${extensionsByMimeType.get(file.mimetype)}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter(_request, file, callback) {
    if (!extensionsByMimeType.has(file.mimetype)) {
      callback(new ApiError(400, 'Poster must be a PNG, JPEG, or WebP image'));
      return;
    }
    callback(null, true);
  },
});

async function hasExpectedImageSignature(file) {
  const image = await open(file.path, 'r');
  const header = Buffer.alloc(12);
  let bytesRead;
  try {
    ({ bytesRead } = await image.read(header, 0, header.length, 0));
  } finally {
    await image.close();
  }

  if (file.mimetype === 'image/png') {
    return (
      bytesRead >= 8 &&
      header.subarray(0, 8).equals(
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
      )
    );
  }
  if (file.mimetype === 'image/jpeg') {
    return bytesRead >= 3 && header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
  }
  return (
    file.mimetype === 'image/webp' &&
    bytesRead >= 12 &&
    header.toString('ascii', 0, 4) === 'RIFF' &&
    header.toString('ascii', 8, 12) === 'WEBP'
  );
}

export function uploadEventPoster(request, response, next) {
  upload.single('poster')(request, response, (error) => {
    if (!error) {
      if (!request.file) {
        next();
        return;
      }

      hasExpectedImageSignature(request.file)
        .then(async (validImage) => {
          if (!validImage) {
            await unlink(request.file.path);
            next(new ApiError(400, 'Uploaded file is not a valid image'));
            return;
          }
          next();
        })
        .catch(next);
      return;
    }

    if (error instanceof multer.MulterError) {
      const status = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
      next(
        new ApiError(
          status,
          status === 413
            ? 'Poster image must be 5 MB or smaller'
            : 'A single poster image is required'
        )
      );
      return;
    }

    next(error);
  });
}

export function getUploadedPosterUrl(filename) {
  const apiBaseUrl =
    process.env.PUBLIC_API_URL ||
    process.env.RENDER_EXTERNAL_URL ||
    `http://localhost:${Number(process.env.PORT) || 5000}`;
  return `${apiBaseUrl.replace(/\/+$/, '')}/uploads/${encodeURIComponent(filename)}`;
}
