import mongoose from 'mongoose';

const bookedSeatSnapshotSchema = new mongoose.Schema(
  {
    seatId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Seat',
      required: true,
    },
    seatNumber: {
      type: String,
      required: true,
    },
    row: {
      type: String,
      required: true,
    },
    section: {
      type: String,
      required: true,
    },
    category: {
      type: String,
      required: true,
    },
    priceAtBooking: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  { _id: false }
);

const bookingSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    event: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
      index: true,
    },
    showtime: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Showtime',
      default: null,
    },
    tickets: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isInteger,
        message: 'tickets must be an integer',
      },
    },
    ticketPriceAtBooking: {
      type: Number,
      required: true,
      min: 0,
    },
    subtotal: {
      type: Number,
      min: 0,
      default: 0,
    },
    charges: {
      type: Number,
      min: 0,
      default: 0,
    },
    totalPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    seats: {
      type: [bookedSeatSnapshotSchema],
      default: [],
    },
    bookedAt: {
      type: Date,
      required: true,
      default: () => new Date(),
    },
    status: {
      type: String,
      enum: ['confirmed', 'cancelled'],
      default: 'confirmed',
      required: true,
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
    eventSnapshot: {
      eventCode: String,
      name: String,
      venue: String,
      theatreLocation: String,
      category: String,
      startsAt: Date,
    },
  },
  {
    timestamps: true,
  }
);

bookingSchema.index({ user: 1, bookedAt: -1 });

const Booking = mongoose.model('Booking', bookingSchema);

export default Booking;
