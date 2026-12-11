import User from '../models/User.js';

export const userRepository = {
  async findByEmail(email, { includePassword = false } = {}) {
    const query = User.findOne({ email: email.trim().toLowerCase() });
    if (includePassword) {
      query.select('+passwordHash');
    }
    return query.exec();
  },

  async findById(id) {
    return User.findById(id).exec();
  },

  async create(userData) {
    return User.create(userData);
  },
};

export default userRepository;
