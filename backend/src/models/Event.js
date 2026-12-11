import mongoose from 'mongoose';

export const EVENT_CATEGORIES = [
  'movie',
  'concert',
  'conference',
  'sports',
  'theatre',
  'other',
];

const seatConfigSchema = new mongoose.Schema(
  {
    rows: { type: Number, min: 1, max: 20, default: 8 },
    seatsPerRow: { type: Number, min: 3, max: 26, default: 10 },
    sections: {
      left: { type: Number, min: 0, default: 2 },
      middle: { type: Number, min: 1, default: 6 },
      right: { type: Number, min: 0, default: 2 },
    },
    categoryPrices: {
      front: { type: Number, min: 0, default: 150 },
      middle: { type: Number, min: 0, default: 250 },
      back: { type: Number, min: 0, default: 200 },
      corner: { type: Number, min: 0, default: 180 },
    },
    rowCategories: {
      type: Map,
      of: String,
      default: undefined,
    },
    cornerSectionsEnabled: {
      type: Boolean,
      default: true,
    },
    maxSeatsPerBooking: {
      type: Number,
      min: 1,
      max: 20,
      default: 10,
    },
    holdDurationMinutes: {
      type: Number,
      min: 1,
      max: 30,
      default: 5,
    },
  },
  { _id: false }
);

const eventSchema = new mongoose.Schema(
  {
    eventCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      maxlength: 50,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: 1000,
    },
    venue: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },
    category: {
      type: String,
      required: true,
      enum: EVENT_CATEGORIES,
      lowercase: true,
      trim: true,
    },
    startsAt: {
      type: Date,
      required: true,
      index: true,
    },
    durationMinutes: {
      type: Number,
      min: 1,
      default: null,
    },
    ticketPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    totalSeats: {
      type: Number,
      min: 0,
      default: null,
    },
    availableSeats: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'availableSeats must be an integer',
      },
    },
    imageUrl: {
      type: String,
      trim: true,
      default: '',
      maxlength: 500,
    },
    seatConfig: {
      type: seatConfigSchema,
      default: undefined,
    },
  },
  {
    timestamps: true,
  }
);

const Event = mongoose.model('Event', eventSchema);

export default Event;
