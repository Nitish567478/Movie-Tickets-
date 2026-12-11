import Event from '../models/Event.js';

export const eventRepository = {
  async create(eventData) {
    return Event.create(eventData);
  },

  async findById(id, session = null) {
    const query = Event.findById(id);
    if (session) {
      query.session(session);
    }
    return query.exec();
  },

  async findByEventCode(eventCode) {
    return Event.findOne({ eventCode: eventCode.trim().toUpperCase() }).exec();
  },

  async findPaginated({ filter, page, limit }) {
    const skip = (page - 1) * limit;
    const [events, total] = await Promise.all([
      Event.find(filter)
        .sort({ startsAt: 1, _id: 1 })
        .skip(skip)
        .limit(limit)
        .exec(),
      Event.countDocuments(filter).exec(),
    ]);

    return {
      events,
      pagination: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  },

  async updateById(id, updateData) {
    return Event.findByIdAndUpdate(
      id,
      { $set: updateData },
      { new: true, runValidators: true }
    ).exec();
  },

  async deleteById(id) {
    return Event.findByIdAndDelete(id).exec();
  },

  async incrementSeats(id, seats, session = null, { includeTotal = false } = {}) {
    const incFields = includeTotal
      ? { availableSeats: seats, totalSeats: seats }
      : { availableSeats: seats };

    return Event.findByIdAndUpdate(
      id,
      { $inc: incFields },
      { new: true, runValidators: true, ...(session ? { session } : {}) }
    ).exec();
  },

  async decrementSeatsIfAvailable(id, tickets, now, session) {
    return Event.findOneAndUpdate(
      {
        _id: id,
        startsAt: { $gt: now },
        availableSeats: { $gte: tickets },
      },
      { $inc: { availableSeats: -tickets } },
      { new: true, session }
    ).exec();
  },
};

export default eventRepository;
