import Booking from '../models/Booking.js';

export const bookingRepository = {
  async createWithSession(data, session) {
    const [created] = await Booking.create([data], { session });
    return created;
  },

  async findById(id, session = null) {
    const query = Booking.findById(id);
    if (session) {
      query.session(session);
    }
    return query.exec();
  },

  async findByIdPopulated(id) {
    return Booking.findById(id)
      .populate(
        'event',
        'eventCode name venue category startsAt ticketPrice availableSeats'
      )
      .exec();
  },

  async findByUserPaginated({ userId, page, limit }) {
    const skip = (page - 1) * limit;
    const filter = { user: userId };

    const [bookings, total] = await Promise.all([
      Booking.find(filter)
        .populate(
          'event',
          'eventCode name venue category startsAt ticketPrice availableSeats'
        )
        .sort({ bookedAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .exec(),
      Booking.countDocuments(filter).exec(),
    ]);

    return {
      bookings,
      pagination: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  },

  async markCancelledIfConfirmed(bookingId, userId, cancelledAt, session) {
    return Booking.findOneAndUpdate(
      {
        _id: bookingId,
        user: userId,
        status: 'confirmed',
      },
      {
        $set: {
          status: 'cancelled',
          cancelledAt,
        },
      },
      { new: true, session }
    ).exec();
  },
};

export default bookingRepository;
