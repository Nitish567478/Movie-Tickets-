import mongoose from 'mongoose';

const settingSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      default: 'platform',
      trim: true,
    },
    maxTicketsPerBooking: {
      type: Number,
      default: 10,
      min: 1,
      max: 20,
      validate: {
        validator: Number.isInteger,
        message: 'maxTicketsPerBooking must be an integer',
      },
    },
    seatHoldDurationMinutes: {
      type: Number,
      default: 5,
      min: 1,
      max: 30,
      validate: {
        validator: Number.isInteger,
        message: 'seatHoldDurationMinutes must be an integer',
      },
    },
    defaultEventVisibility: {
      type: String,
      enum: ['published', 'draft'],
      default: 'published',
    },
    allowNewRegistrations: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

settingSchema.statics.getPlatformSettings = async function getPlatformSettings() {
  const existing = await this.findOne({ key: 'platform' }).lean().exec();
  if (existing) {
    return {
      maxTicketsPerBooking: existing.maxTicketsPerBooking ?? 10,
      seatHoldDurationMinutes: existing.seatHoldDurationMinutes ?? 5,
      defaultEventVisibility: existing.defaultEventVisibility || 'published',
      allowNewRegistrations: existing.allowNewRegistrations !== false,
    };
  }

  const created = await this.create({ key: 'platform' });
  return {
    maxTicketsPerBooking: created.maxTicketsPerBooking,
    seatHoldDurationMinutes: created.seatHoldDurationMinutes,
    defaultEventVisibility: created.defaultEventVisibility,
    allowNewRegistrations: created.allowNewRegistrations,
  };
};

const Setting = mongoose.model('Setting', settingSchema);

export default Setting;
