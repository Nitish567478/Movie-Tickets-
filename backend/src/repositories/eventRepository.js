import Event from '../models/Event.js';

export const eventRepository = {
  async create(eventData) {
    return Event.create(eventData);
  },

  async findById(id) {
    return Event.findById(id).exec();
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

  async incrementSeats(id, seats) {
    return Event.findByIdAndUpdate(
      id,
      { $inc: { availableSeats: seats } },
      { new: true, runValidators: true }
    ).exec();
  },
};

export default eventRepository;
