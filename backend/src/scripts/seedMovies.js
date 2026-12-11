import 'dotenv/config';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import mongoose from 'mongoose';
import { connectDatabase } from '../config/database.js';
import Event from '../models/Event.js';
import { ensureSeatsInitialized } from '../services/seatService.js';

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
    ticketPrice: 320,
    availableSeats: 80,
    totalSeats: 80,
    imageUrl: '/posters/spider-verse.jpg',
    seatConfig: {
      rows: 8,
      seatsPerRow: 10,
      sections: { left: 2, middle: 6, right: 2 },
      categoryPrices: { front: 320, middle: 480, back: 400, corner: 350 },
      cornerSectionsEnabled: true,
      maxSeatsPerBooking: 10,
      holdDurationMinutes: 5,
    },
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
    ticketPrice: 280,
    availableSeats: 80,
    totalSeats: 80,
    imageUrl: '/posters/supernova-kaiju.jpg',
    seatConfig: {
      rows: 8,
      seatsPerRow: 10,
      sections: { left: 2, middle: 6, right: 2 },
      categoryPrices: { front: 280, middle: 450, back: 360, corner: 320 },
      cornerSectionsEnabled: true,
      maxSeatsPerBooking: 10,
      holdDurationMinutes: 5,
    },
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
    ticketPrice: 250,
    availableSeats: 80,
    totalSeats: 80,
    imageUrl: '/posters/legend-of-zelda.jpg',
    seatConfig: {
      rows: 8,
      seatsPerRow: 10,
      sections: { left: 2, middle: 6, right: 2 },
      categoryPrices: { front: 250, middle: 420, back: 340, corner: 300 },
      cornerSectionsEnabled: true,
      maxSeatsPerBooking: 10,
      holdDurationMinutes: 5,
    },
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
    ticketPrice: 300,
    availableSeats: 80,
    totalSeats: 80,
    imageUrl: '/posters/starfighter.jpg',
    seatConfig: {
      rows: 8,
      seatsPerRow: 10,
      sections: { left: 2, middle: 6, right: 2 },
      categoryPrices: { front: 300, middle: 490, back: 390, corner: 340 },
      cornerSectionsEnabled: true,
      maxSeatsPerBooking: 10,
      holdDurationMinutes: 5,
    },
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
    ticketPrice: 350,
    availableSeats: 80,
    totalSeats: 80,
    imageUrl: '/posters/secret-wars.jpg',
    seatConfig: {
      rows: 8,
      seatsPerRow: 10,
      sections: { left: 2, middle: 6, right: 2 },
      categoryPrices: { front: 350, middle: 580, back: 460, corner: 410 },
      cornerSectionsEnabled: true,
      maxSeatsPerBooking: 10,
      holdDurationMinutes: 5,
    },
  },
];

export async function seedLatestMovies(movies = LATEST_MOVIES) {
  let createdCount = 0;

  for (const movie of movies) {
    let eventDoc = await Event.findOne({ eventCode: movie.eventCode }).exec();
    if (!eventDoc) {
      eventDoc = await Event.create(movie);
      createdCount += 1;
    } else {
      let changed = false;
      if (movie.imageUrl && eventDoc.imageUrl !== movie.imageUrl) {
        eventDoc.imageUrl = movie.imageUrl;
        changed = true;
      }
      if (!eventDoc.description && movie.description) {
        eventDoc.description = movie.description;
        changed = true;
      }
      if (!eventDoc.durationMinutes && movie.durationMinutes) {
        eventDoc.durationMinutes = movie.durationMinutes;
        changed = true;
      }
      if (!eventDoc.seatConfig?.rows && movie.seatConfig) {
        eventDoc.seatConfig = movie.seatConfig;
        changed = true;
      }
      if (changed) {
        await eventDoc.save();
      }
    }

    await ensureSeatsInitialized(eventDoc);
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
