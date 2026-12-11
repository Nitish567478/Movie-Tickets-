import mongoose from 'mongoose';

export const SEAT_SECTIONS = ['left', 'middle', 'right'];
export const SEAT_CATEGORIES = ['front', 'middle', 'back', 'corner', 'premium'];
export const SEAT_STATUSES = ['available', 'held', 'booked', 'blocked'];

const seatSchema = new mongoose.Schema(
  {
    event: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
      index: true,
    },
    showtime: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Showtime',
      required: true,
      index: true,
    },
    seatNumber: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    row: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    column: {
      type: Number,
      required: true,
      min: 1,
    },
    section: {
      type: String,
      required: true,
      enum: SEAT_SECTIONS,
    },
    category: {
      type: String,
      required: true,
      enum: SEAT_CATEGORIES,
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    status: {
      type: String,
      required: true,
      enum: SEAT_STATUSES,
      default: 'available',
    },
    heldBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    holdExpiresAt: {
      type: Date,
      default: null,
    },
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

seatSchema.index({ showtime: 1, seatNumber: 1 }, { unique: true });
seatSchema.index({ showtime: 1, status: 1, holdExpiresAt: 1 });

const Seat = mongoose.model('Seat', seatSchema);

export default Seat;
