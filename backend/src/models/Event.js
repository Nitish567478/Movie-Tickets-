import mongoose from 'mongoose';

export const EVENT_CATEGORIES = [
  'movie',
  'concert',
  'conference',
  'sports',
  'theatre',
  'other',
];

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
    theatreLocation: {
      type: String,
      trim: true,
      default: '',
      maxlength: 150,
    },
    language: {
      type: String,
      trim: true,
      default: '',
      maxlength: 60,
    },
    genre: {
      type: String,
      trim: true,
      default: '',
      maxlength: 80,
    },
    category: {
      type: String,
      required: true,
      enum: EVENT_CATEGORIES,
      lowercase: true,
      trim: true,
    },
    status: {
      type: String,
      enum: ['draft', 'published'],
      default: 'published',
      index: true,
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
    convenienceFee: {
      type: Number,
      min: 0,
      default: 0,
    },
    totalSeats: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'totalSeats must be an integer',
      },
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
  },
  {
    timestamps: true,
  }
);

eventSchema.pre('validate', function syncDefaultTotalSeats(next) {
  if (this.totalSeats === undefined || this.totalSeats === null) {
    this.totalSeats = this.availableSeats;
  }
  next();
});

const Event = mongoose.model('Event', eventSchema);

export default Event;
