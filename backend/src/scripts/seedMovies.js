import 'dotenv/config';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import mongoose from 'mongoose';
import { connectDatabase } from '../config/database.js';
import Event from '../models/Event.js';

export const LATEST_MOVIES = [
  {
    eventCode: 'MOV-2027-001',
    name: 'Spider-Man: Beyond the Spider-Verse',
    venue: 'IMAX 3D Dome Cinema',
    category: 'movie',
    startsAt: new Date('2027-06-18T18:30:00.000Z'),
    ticketPrice: 450,
    availableSeats: 180,
    imageUrl: '/posters/spider-verse.jpg',
  },
  {
    eventCode: 'MOV-2027-002',
    name: 'Godzilla x Kong: Supernova',
    venue: 'Grand Multiplex IMAX',
    category: 'movie',
    startsAt: new Date('2027-03-25T19:00:00.000Z'),
    ticketPrice: 420,
    availableSeats: 200,
    imageUrl: '/posters/supernova-kaiju.jpg',
  },
  {
    eventCode: 'MOV-2027-003',
    name: 'The Legend of Zelda',
    venue: 'PVR Premiere Screen 1',
    category: 'movie',
    startsAt: new Date('2027-04-30T17:30:00.000Z'),
    ticketPrice: 380,
    availableSeats: 160,
    imageUrl: '/posters/legend-of-zelda.jpg',
  },
  {
    eventCode: 'MOV-2027-004',
    name: 'Star Wars: Starfighter',
    venue: 'Galaxy IMAX Screen 2',
    category: 'movie',
    startsAt: new Date('2027-05-28T20:00:00.000Z'),
    ticketPrice: 480,
    availableSeats: 150,
    imageUrl: '/posters/starfighter.jpg',
  },
  {
    eventCode: 'MOV-2027-005',
    name: 'Avengers: Secret Wars',
    venue: 'City Arena IMAX Flagship',
    category: 'movie',
    startsAt: new Date('2027-12-17T18:00:00.000Z'),
    ticketPrice: 550,
    availableSeats: 240,
    imageUrl: '/posters/secret-wars.jpg',
  },
];

export async function seedLatestMovies(movies = LATEST_MOVIES) {
  let createdCount = 0;

  for (const movie of movies) {
    const existing = await Event.findOne({ eventCode: movie.eventCode }).exec();
    if (!existing) {
      await Event.create(movie);
      createdCount += 1;
    } else if (movie.imageUrl && existing.imageUrl !== movie.imageUrl) {
      existing.imageUrl = movie.imageUrl;
      await existing.save();
    }
  }

  return { createdCount, totalSampleMovies: movies.length };
}

async function runCli() {
  await connectDatabase();
  try {
    const result = await seedLatestMovies();
    console.log(
      `Seeded movies: ${result.createdCount} created (${result.totalSampleMovies} total sample movies ensured)`
    );
  } finally {
    await mongoose.disconnect();
  }
}

const isMainModule =
  process.argv[1] &&
  pathToFileURL(resolve(process.argv[1])).href === import.meta.url;

if (isMainModule) {
  runCli().catch((err) => {
    console.error('Movie seed failed:', err.message);
    process.exit(1);
  });
}
