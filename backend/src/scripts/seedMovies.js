import 'dotenv/config';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import mongoose from 'mongoose';
import { connectDatabase } from '../config/database.js';
import Event from '../models/Event.js';
import { ensureDefaultShowtimeForEvent } from '../services/seatService.js';

export const SAMPLE_MOVIES = [
  {
    eventCode: 'IND-2027-001',
    name: 'Kalki 2898 AD (Demo Screening)',
    description:
      'Demonstration Indian sci-fi mythological spectacle set in a futuristic Kashi and the Complex.',
    venue: 'PVR Luxe IMAX',
    theatreLocation: 'Bengaluru, Karnataka',
    language: 'Hindi / Telugu',
    genre: 'Sci-Fi Action',
    category: 'movie',
    startsAt: new Date('2027-04-15T18:30:00.000Z'),
    durationMinutes: 175,
    ticketPrice: 150,
    convenienceFee: 25,
    totalSeats: 80,
    availableSeats: 80,
    imageUrl: '/posters/kalki-demo.jpg',
    seatConfig: {
      rows: 8,
      seatsPerRow: 10,
      sections: { left: 2, middle: 6, right: 2 },
      premiumRows: ['H'],
      cornerSectionsEnabled: true,
      categoryPrices: {
        front: 150,
        middle: 250,
        back: 200,
        corner: 180,
        premium: 350,
      },
      maxSeatsPerBooking: 10,
      holdDurationMinutes: 5,
    },
  },
  {
    eventCode: 'IND-2027-002',
    name: 'Vikram: Shadow Ops (Demo Screening)',
    description:
      'Demonstration Tamil high-octane action thriller following an undercover task force.',
    venue: 'Sathyam Cinemas Flagship',
    theatreLocation: 'Chennai, Tamil Nadu',
    language: 'Tamil',
    genre: 'Action Thriller',
    category: 'movie',
    startsAt: new Date('2027-05-10T19:00:00.000Z'),
    durationMinutes: 160,
    ticketPrice: 140,
    convenienceFee: 20,
    totalSeats: 80,
    availableSeats: 80,
    imageUrl: '/posters/vikram-demo.jpg',
    seatConfig: {
      rows: 8,
      seatsPerRow: 10,
      sections: { left: 2, middle: 6, right: 2 },
      premiumRows: ['H'],
      cornerSectionsEnabled: true,
      categoryPrices: {
        front: 140,
        middle: 230,
        back: 190,
        corner: 170,
        premium: 320,
      },
      maxSeatsPerBooking: 10,
      holdDurationMinutes: 5,
    },
  },
  {
    eventCode: 'IND-2027-003',
    name: 'Seshachalam Chronicles (Demo Screening)',
    description:
      'Demonstration Telugu forest action drama set in the misty Eastern Ghats.',
    venue: 'AMB Cinemas Screen 1',
    theatreLocation: 'Hyderabad, Telangana',
    language: 'Telugu / Malayalam',
    genre: 'Action Drama',
    category: 'movie',
    startsAt: new Date('2027-05-22T17:30:00.000Z'),
    durationMinutes: 165,
    ticketPrice: 160,
    convenienceFee: 20,
    totalSeats: 80,
    availableSeats: 80,
    imageUrl: '/posters/forest-demo.jpg',
    seatConfig: {
      rows: 8,
      seatsPerRow: 10,
      sections: { left: 2, middle: 6, right: 2 },
      premiumRows: ['H'],
      cornerSectionsEnabled: true,
      categoryPrices: {
        front: 160,
        middle: 260,
        back: 210,
        corner: 190,
        premium: 360,
      },
      maxSeatsPerBooking: 10,
      holdDurationMinutes: 5,
    },
  },
  {
    eventCode: 'MOV-2027-001',
    name: 'Spider-Man: Beyond the Spider-Verse',
    description:
      'Miles Morales journeys across uncharted dimensions with Gwen Stacy to save the multiverse.',
    venue: 'IMAX 3D Dome Cinema',
    theatreLocation: 'Mumbai, Maharashtra',
    language: 'English / Hindi',
    genre: 'Animation Action',
    category: 'movie',
    startsAt: new Date('2027-06-18T18:30:00.000Z'),
    durationMinutes: 145,
    ticketPrice: 200,
    convenienceFee: 25,
    totalSeats: 80,
    availableSeats: 80,
    imageUrl: '/posters/spider-verse.jpg',
    seatConfig: {
      rows: 8,
      seatsPerRow: 10,
      sections: { left: 2, middle: 6, right: 2 },
      premiumRows: ['H'],
      cornerSectionsEnabled: true,
      categoryPrices: {
        front: 200,
        middle: 320,
        back: 260,
        corner: 240,
        premium: 420,
      },
      maxSeatsPerBooking: 10,
      holdDurationMinutes: 5,
    },
  },
  {
    eventCode: 'MOV-2027-002',
    name: 'Godzilla x Kong: Supernova',
    description:
      'Titan-scale survival erupts when a cosmic threat awakens beneath the Pacific.',
    venue: 'Grand Multiplex IMAX',
    theatreLocation: 'New Delhi',
    language: 'English / Hindi',
    genre: 'Monster Sci-Fi',
    category: 'movie',
    startsAt: new Date('2027-03-25T19:00:00.000Z'),
    durationMinutes: 132,
    ticketPrice: 180,
    convenienceFee: 20,
    totalSeats: 80,
    availableSeats: 80,
    imageUrl: '/posters/supernova-kaiju.jpg',
    seatConfig: {
      rows: 8,
      seatsPerRow: 10,
      sections: { left: 2, middle: 6, right: 2 },
      premiumRows: ['H'],
      cornerSectionsEnabled: true,
      categoryPrices: {
        front: 180,
        middle: 290,
        back: 240,
        corner: 210,
        premium: 390,
      },
      maxSeatsPerBooking: 10,
      holdDurationMinutes: 5,
    },
  },
  {
    eventCode: 'MOV-2027-003',
    name: 'The Legend of Zelda',
    description:
      'A sweeping live-action adventure across Hyrule as Link and Zelda confront ancient forces.',
    venue: 'PVR Premiere Screen 1',
    theatreLocation: 'Pune, Maharashtra',
    language: 'English',
    genre: 'Fantasy Adventure',
    category: 'movie',
    startsAt: new Date('2027-04-30T17:30:00.000Z'),
    durationMinutes: 138,
    ticketPrice: 170,
    convenienceFee: 20,
    totalSeats: 80,
    availableSeats: 80,
    imageUrl: '/posters/legend-of-zelda.jpg',
    seatConfig: {
      rows: 8,
      seatsPerRow: 10,
      sections: { left: 2, middle: 6, right: 2 },
      premiumRows: ['H'],
      cornerSectionsEnabled: true,
      categoryPrices: {
        front: 170,
        middle: 270,
        back: 220,
        corner: 200,
        premium: 360,
      },
      maxSeatsPerBooking: 10,
      holdDurationMinutes: 5,
    },
  },
  {
    eventCode: 'MOV-2027-004',
    name: 'Star Wars: Starfighter',
    description:
      'An elite squadron of starfighter pilots races through uncharted nebulae.',
    venue: 'Galaxy IMAX Screen 2',
    theatreLocation: 'Bengaluru, Karnataka',
    language: 'English',
    genre: 'Space Opera',
    category: 'movie',
    startsAt: new Date('2027-05-28T20:00:00.000Z'),
    durationMinutes: 140,
    ticketPrice: 200,
    convenienceFee: 25,
    totalSeats: 80,
    availableSeats: 80,
    imageUrl: '/posters/starfighter.jpg',
    seatConfig: {
      rows: 8,
      seatsPerRow: 10,
      sections: { left: 2, middle: 6, right: 2 },
      premiumRows: ['H'],
      cornerSectionsEnabled: true,
      categoryPrices: {
        front: 200,
        middle: 310,
        back: 250,
        corner: 230,
        premium: 410,
      },
      maxSeatsPerBooking: 10,
      holdDurationMinutes: 5,
    },
  },
  {
    eventCode: 'MOV-2027-005',
    name: 'Avengers: Secret Wars',
    description:
      'Earth’s mightiest heroes and multiversal allies assemble on Battleworld.',
    venue: 'City Arena IMAX Flagship',
    theatreLocation: 'Mumbai, Maharashtra',
    language: 'English / Hindi',
    genre: 'Superhero Epic',
    category: 'movie',
    startsAt: new Date('2027-12-17T18:00:00.000Z'),
    durationMinutes: 168,
    ticketPrice: 220,
    convenienceFee: 30,
    totalSeats: 80,
    availableSeats: 80,
    imageUrl: '/posters/secret-wars.jpg',
    seatConfig: {
      rows: 8,
      seatsPerRow: 10,
      sections: { left: 2, middle: 6, right: 2 },
      premiumRows: ['H'],
      cornerSectionsEnabled: true,
      categoryPrices: {
        front: 220,
        middle: 350,
        back: 280,
        corner: 250,
        premium: 450,
      },
      maxSeatsPerBooking: 10,
      holdDurationMinutes: 5,
    },
  },
];

export async function seedLatestMovies(movies = SAMPLE_MOVIES) {
  let createdCount = 0;

  for (const movie of movies) {
    const { seatConfig, ...eventFields } = movie;
    let eventDoc = await Event.findOne({ eventCode: movie.eventCode }).exec();
    if (!eventDoc) {
      eventDoc = await Event.create(eventFields);
      createdCount += 1;
    } else {
      let changed = false;
      for (const field of [
        'imageUrl',
        'description',
        'durationMinutes',
        'theatreLocation',
        'language',
        'genre',
        'convenienceFee',
      ]) {
        if (eventFields[field] && !eventDoc[field]) {
          eventDoc[field] = eventFields[field];
          changed = true;
        }
      }
      if (changed) {
        await eventDoc.save();
      }
    }

    await ensureDefaultShowtimeForEvent(eventDoc, seatConfig);
  }

  return { createdCount, totalSampleMovies: movies.length };
}

async function runCli() {
  await connectDatabase();
  try {
    const result = await seedLatestMovies();
    console.log(
      `Seeded movies & showtimes: ${result.createdCount} created (${result.totalSampleMovies} total demo movies ensured)`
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
