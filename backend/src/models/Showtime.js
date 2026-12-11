import mongoose from 'mongoose';

const showtimeSeatConfigSchema = new mongoose.Schema(
  {
    rows: { type: Number, min: 1, max: 20, default: 8 },
    seatsPerRow: { type: Number, min: 3, max: 26, default: 10 },
    sections: {
      left: { type: Number, min: 0, default: 2 },
      middle: { type: Number, min: 1, default: 6 },
      right: { type: Number, min: 0, default: 2 },
    },
    premiumRows: {
      type: [String],
      default: [],
    },
    cornerSectionsEnabled: {
      type: Boolean,
      default: true,
    },
    categoryPrices: {
      front: { type: Number, min: 0, default: 150 },
      middle: { type: Number, min: 0, default: 250 },
      back: { type: Number, min: 0, default: 200 },
      corner: { type: Number, min: 0, default: 180 },
      premium: { type: Number, min: 0, default: 350 },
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

const showtimeSchema = new mongoose.Schema(
  {
    event: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
      index: true,
    },
    theatreName: {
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
    startsAt: {
      type: Date,
      required: true,
      index: true,
    },
    seatConfig: {
      type: showtimeSeatConfigSchema,
      required: true,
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
  },
  {
    timestamps: true,
  }
);

showtimeSchema.index({ event: 1, startsAt: 1 });

const Showtime = mongoose.model('Showtime', showtimeSchema);

export default Showtime;
