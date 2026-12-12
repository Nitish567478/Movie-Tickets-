import 'dotenv/config';
import app from './app.js';
import { connectDatabase } from './config/database.js';

const PORT = Number(process.env.PORT) || 5000;
const HOST = process.env.HOST || '0.0.0.0';

async function startServer() {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET environment variable is required');
  }

  await connectDatabase();
  app.listen(PORT, HOST, () => {
    console.log(`Server listening on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err.message);
  if (
    /whitelist|server selection|ECONNREFUSED|ENOTFOUND/i.test(err.message || '')
  ) {
    console.error(
      'Hint: Verify MONGODB_URI and ensure MongoDB Atlas Network Access allows your server IP (use 0.0.0.0/0 for Render).'
    );
  }
  process.exit(1);
});
