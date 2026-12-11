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
    description:
      'Miles Morales journeys across uncharted dimensions with Gwen Stacy and a new Spider-Society to save the multiverse.',
    venue: 'IMAX 3D Dome Cinema',
    category: 'movie',
    startsAt: new Date('2027-06-18T18:30:00.000Z'),
    durationMinutes: 145,
    ticketPrice: 450,
    totalSeats: 180,
    availableSeats: 180,
    imageUrl: '/posters/spider-verse.jpg',
  },
  {
    eventCode: 'MOV-2027-002',
    name: 'Godzilla x Kong: Supernova',
    description:
      'Titan-scale survival erupts when a cosmic threat awakens beneath the Pacific, forcing Godzilla and Kong into an uneasy alliance.',
    venue: 'Grand Multiplex IMAX',
    category: 'movie',
    startsAt: new Date('2027-03-25T19:00:00.000Z'),
    durationMinutes: 132,
    ticketPrice: 420,
    totalSeats: 200,
    availableSeats: 200,
    imageUrl: '/posters/supernova-kaiju.jpg',
  },
  {
    eventCode: 'MOV-2027-003',
    name: 'The Legend of Zelda',
    description:
      'A sweeping live-action adventure across Hyrule as Link and Zelda confront ancient forces rising from the shadowed temple.',
    venue: 'PVR Premiere Screen 1',
    category: 'movie',
    startsAt: new Date('2027-04-30T17:30:00.000Z'),
    durationMinutes: 138,
    ticketPrice: 380,
    totalSeats: 160,
    availableSeats: 160,
    imageUrl: '/posters/legend-of-zelda.jpg',
  },
  {
    eventCode: 'MOV-2027-004',
    name: 'Star Wars: Starfighter',
    description:
      'An elite squadron of starfighter pilots races through uncharted nebulae to protect a fledgling Republic outpost.',
    venue: 'Galaxy IMAX Screen 2',
    category: 'movie',
    startsAt: new Date('2027-05-28T20:00:00.000Z'),
    durationMinutes: 140,
    ticketPrice: 480,
    totalSeats: 150,
    availableSeats: 150,
    imageUrl: '/posters/starfighter.jpg',
  },
  {
    eventCode: 'MOV-2027-005',
    name: 'Avengers: Secret Wars',
    description:
      'Earth’s mightiest heroes and multiversal allies assemble on Battleworld in the culminating chapter of the saga.',
    venue: 'City Arena IMAX Flagship',
    category: 'movie',
    startsAt: new Date('2027-12-17T18:00:00.000Z'),
    durationMinutes: 168,
    ticketPrice: 550,
    totalSeats: 240,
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
    } else {
      let changed = false;
      if (movie.imageUrl && existing.imageUrl !== movie.imageUrl) {
        existing.imageUrl = movie.imageUrl;
        changed = true;
      }
      if (!existing.description && movie.description) {
        existing.description = movie.description;
        changed = true;
      }
      if (!existing.durationMinutes && movie.durationMinutes) {
        existing.durationMinutes = movie.durationMinutes;
        changed = true;
      }
      if (!existing.totalSeats) {
        existing.totalSeats = existing.availableSeats;
        changed = true;
      }
      if (changed) {
        await existing.save();
      }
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
