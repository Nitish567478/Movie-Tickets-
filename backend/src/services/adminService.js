import Event, { EVENT_CATEGORIES } from '../models/Event.js';
import Showtime from '../models/Showtime.js';
import Seat from '../models/Seat.js';
import Booking from '../models/Booking.js';
import AuditLog from '../models/AuditLog.js';
import User from '../models/User.js';
import Setting from '../models/Setting.js';
import bcrypt from 'bcryptjs';
import ApiError from '../utils/ApiError.js';
import { runInTransaction } from '../utils/transaction.js';
import seatRepository from '../repositories/seatRepository.js';
import { ensureDefaultShowtimeForEvent, syncShowtimeAndEventCounts } from './seatService.js';
import { escapeRegex } from '../validators/eventSchemas.js';

function getIsoWeekKey(date) {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export const adminService = {
  async getDashboardData({ search = '', category = '' } = {}) {
    const now = new Date();

    const [allEvents, allBookings] = await Promise.all([
      Event.find({}).sort({ startsAt: 1, _id: 1 }).lean().exec(),
      Booking.find({})
        .populate('user', 'name email role')
        .populate('event', 'eventCode name venue theatreLocation category startsAt')
        .sort({ bookedAt: -1, _id: -1 })
        .lean()
        .exec(),
    ]);

    const upcomingList = allEvents.filter(
      (ev) => new Date(ev.startsAt) > now
    );

    let confirmedBookings = 0;
    let cancelledBookings = 0;
    let totalTicketsSold = 0;
    let totalRevenue = 0;

    for (const booking of allBookings) {
      if (booking.status === 'confirmed') {
        confirmedBookings += 1;
        totalTicketsSold += booking.tickets || 0;
        totalRevenue += booking.totalPrice || 0;
      } else if (booking.status === 'cancelled') {
        cancelledBookings += 1;
      }
    }

    const availableTickets = upcomingList.reduce(
      (sum, ev) => sum + (ev.availableSeats || 0),
      0
    );

    const stats = {
      totalEvents: allEvents.length,
      upcomingEvents: upcomingList.length,
      totalBookings: allBookings.length,
      confirmedBookings,
      cancelledBookings,
      totalTicketsSold,
      availableTickets,
      totalRevenue: Math.round(totalRevenue * 100) / 100,
    };

    const trimmedSearch = search.trim();
    const trimmedCategory = category.trim().toLowerCase();
    const searchRegex = trimmedSearch
      ? new RegExp(escapeRegex(trimmedSearch), 'i')
      : null;

    const filteredEvents = allEvents.filter((ev) => {
      if (
        trimmedCategory &&
        EVENT_CATEGORIES.includes(trimmedCategory) &&
        ev.category !== trimmedCategory
      ) {
        return false;
      }
      if (
        searchRegex &&
        !searchRegex.test(ev.name) &&
        !searchRegex.test(ev.venue) &&
        !searchRegex.test(ev.eventCode)
      ) {
        return false;
      }
      return true;
    });

    const categoryMap = new Map();
    for (const cat of EVENT_CATEGORIES) {
      categoryMap.set(cat, { category: cat, events: 0, availableSeats: 0 });
    }
    for (const ev of allEvents) {
      const entry = categoryMap.get(ev.category) || {
        category: ev.category,
        events: 0,
        availableSeats: 0,
      };
      entry.events += 1;
      entry.availableSeats += ev.availableSeats || 0;
      categoryMap.set(ev.category, entry);
    }

    const activity = [];
    for (const ev of allEvents) {
      activity.push({
        id: `ev-create-${ev._id}`,
        type: 'event_created',
        message: `Event ${ev.eventCode} (${ev.name}) created with ${ev.totalSeats ?? ev.availableSeats} seats`,
        timestamp: ev.createdAt,
      });
      if (
        ev.updatedAt &&
        ev.createdAt &&
        new Date(ev.updatedAt).getTime() - new Date(ev.createdAt).getTime() > 500
      ) {
        activity.push({
          id: `ev-update-${ev._id}`,
          type: 'event_updated',
          message: `Event ${ev.eventCode} updated (${ev.availableSeats} seats available)`,
          timestamp: ev.updatedAt,
        });
      }
    }

    for (const b of allBookings) {
      const userName = b.user?.name || 'Customer';
      const eventName = b.event?.name || b.eventSnapshot?.name || 'Event';
      activity.push({
        id: `bk-confirm-${b._id}`,
        type: 'booking_confirmed',
        message: `${userName} booked ${b.tickets} ticket(s) for ${eventName}`,
        timestamp: b.bookedAt,
      });
      if (b.status === 'cancelled' && b.cancelledAt) {
        activity.push({
          id: `bk-cancel-${b._id}`,
          type: 'booking_cancelled',
          message: `${userName} cancelled ${b.tickets} ticket(s) for ${eventName}`,
          timestamp: b.cancelledAt,
        });
      }
    }

    activity.sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );

    return {
      stats,
      events: filteredEvents,
      bookings: allBookings.slice(0, 50),
      categoryBreakdown: Array.from(categoryMap.values()).filter(
        (c) => c.events > 0
      ),
      recentActivity: activity.slice(0, 20),
    };
  },

  async getAdminUsers({
    search = '',
    status = 'all',
    role = 'all',
    page = 1,
    limit = 20,
  } = {}) {
    const conditions = [];
    const trimmedSearch = search.trim();
    if (trimmedSearch) {
      const regex = new RegExp(escapeRegex(trimmedSearch), 'i');
      conditions.push({ $or: [{ name: regex }, { email: regex }] });
    }
    if (status === 'active') {
      conditions.push({
        $or: [{ isActive: true }, { isActive: { $exists: false } }],
      });
    } else if (status === 'inactive') {
      conditions.push({ isActive: false });
    }
    if (role !== 'all') conditions.push({ role });

    const filter =
      conditions.length > 1
        ? { $and: conditions }
        : conditions[0] || {};
    const skip = (page - 1) * limit;

    const [users, total, allUsers, bookingStats] = await Promise.all([
      User.find(filter)
        .select('name email role isActive createdAt')
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .lean()
        .exec(),
      User.countDocuments(filter).exec(),
      User.find({}).select('isActive').lean().exec(),
      Booking.aggregate([
        {
          $group: {
            _id: '$user',
            bookingCount: { $sum: 1 },
            confirmedBookings: {
              $sum: { $cond: [{ $eq: ['$status', 'confirmed'] }, 1, 0] },
            },
            tickets: {
              $sum: {
                $cond: [
                  { $eq: ['$status', 'confirmed'] },
                  { $ifNull: ['$tickets', 0] },
                  0,
                ],
              },
            },
            lastBookingAt: { $max: '$bookedAt' },
          },
        },
      ]).exec(),
    ]);

    const statsByUserId = new Map(
      bookingStats.map((item) => [item._id.toString(), item])
    );
    const safeUsers = users.map((user) => {
      const stats = statsByUserId.get(user._id.toString());
      return {
        ...user,
        isActive: user.isActive !== false,
        bookingCount: stats?.bookingCount || 0,
        confirmedBookings: stats?.confirmedBookings || 0,
        tickets: stats?.tickets || 0,
        lastBookingAt: stats?.lastBookingAt || null,
      };
    });

    const activeUsers = allUsers.filter((user) => user.isActive !== false).length;
    return {
      users: safeUsers,
      stats: {
        total: allUsers.length,
        active: activeUsers,
        inactive: allUsers.length - activeUsers,
      },
      pagination: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  },

  async getAdminUser(userId) {
    const user = await User.findById(userId)
      .select('name email role isActive createdAt')
      .lean()
      .exec();
    if (!user) throw new ApiError(404, 'User not found');

    const bookings = await Booking.find({ user: userId })
      .select('tickets seats status bookedAt cancelledAt eventSnapshot')
      .populate('event', 'eventCode name venue category startsAt')
      .populate('showtime', 'theatreName startsAt')
      .sort({ bookedAt: -1, _id: -1 })
      .lean()
      .exec();

    return {
      user: { ...user, isActive: user.isActive !== false },
      bookings,
    };
  },

  async updateAdminUserStatus(actorId, userId, isActive) {
    return runInTransaction(async (session) => {
      const user = await User.findById(userId).session(session).exec();
      if (!user) throw new ApiError(404, 'User not found');
      if (user.role === 'admin') {
        throw new ApiError(409, 'Admin accounts cannot be deactivated');
      }
      if (actorId === userId && !isActive) {
        throw new ApiError(409, 'You cannot deactivate your own account');
      }

      user.isActive = isActive;
      await user.save({ session });
      await AuditLog.create(
        [
          {
            actor: actorId,
            action: isActive ? 'user_activated' : 'user_deactivated',
            targetType: 'user',
            targetId: userId,
            details: { email: user.email, isActive },
          },
        ],
        { session }
      );

      return {
        user: {
          _id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          isActive: user.isActive,
          createdAt: user.createdAt,
        },
      };
    });
  },

  async getAdminSeats({ eventId = '', showtimeId = '' } = {}) {
    await seatRepository.releaseExpiredHolds(null, new Date());

    const events = await Event.find({}).sort({ startsAt: 1 }).lean().exec();
    for (const ev of events) {
      await ensureDefaultShowtimeForEvent(ev);
    }

    const showtimes = await Showtime.find(
      eventId ? { event: eventId } : {}
    )
      .populate('event', 'eventCode name category venue theatreLocation startsAt')
      .sort({ startsAt: 1 })
      .lean()
      .exec();

    const selectedShowtime = showtimeId
      ? showtimes.find((s) => s._id.toString() === showtimeId) || showtimes[0]
      : showtimes[0];

    let seats = [];
    let summary = {
      totalSeats: 0,
      availableCount: 0,
      heldCount: 0,
      bookedCount: 0,
      blockedCount: 0,
    };

    if (selectedShowtime) {
      summary = await syncShowtimeAndEventCounts(selectedShowtime._id);
      seats = await Seat.find({ showtime: selectedShowtime._id })
        .populate('heldBy', 'name email')
        .sort({ row: 1, column: 1 })
        .lean()
        .exec();
    }

    const auditLogs = await AuditLog.find({})
      .populate('actor', 'name email')
      .sort({ createdAt: -1 })
      .limit(20)
      .lean()
      .exec();

    return {
      events,
      showtimes,
      selectedShowtime: selectedShowtime || null,
      seats,
      summary,
      auditLogs,
    };
  },

  async getAdminBookings({
    search = '',
    eventId = '',
    showtimeId = '',
    status = '',
    fromDate = '',
    toDate = '',
  } = {}) {
    await seatRepository.releaseExpiredHolds(null, new Date());

    const filter = {};
    if (eventId) filter.event = eventId;
    if (showtimeId) filter.showtime = showtimeId;
    if (status && ['confirmed', 'cancelled'].includes(status)) {
      filter.status = status;
    }
    if (fromDate || toDate) {
      filter.bookedAt = {};
      if (fromDate && !Number.isNaN(Date.parse(fromDate))) {
        filter.bookedAt.$gte = new Date(fromDate);
      }
      if (toDate && !Number.isNaN(Date.parse(toDate))) {
        filter.bookedAt.$lte = new Date(toDate);
      }
      if (Object.keys(filter.bookedAt).length === 0) {
        delete filter.bookedAt;
      }
    }

    const allMatched = await Booking.find(filter)
      .populate('user', 'name email role')
      .populate('event', 'eventCode name venue theatreLocation category startsAt')
      .populate('showtime', 'theatreName theatreLocation startsAt')
      .sort({ bookedAt: -1, _id: -1 })
      .lean()
      .exec();

    const trimmedSearch = search.trim();
    const searchRegex = trimmedSearch
      ? new RegExp(escapeRegex(trimmedSearch), 'i')
      : null;

    const bookings = searchRegex
      ? allMatched.filter((b) => {
          const idMatch = searchRegex.test(b._id.toString());
          const nameMatch = searchRegex.test(b.user?.name || '');
          const emailMatch = searchRegex.test(b.user?.email || '');
          const eventMatch = searchRegex.test(
            b.event?.name || b.eventSnapshot?.name || ''
          );
          return idMatch || nameMatch || emailMatch || eventMatch;
        })
      : allMatched;

    const activeHolds = await Seat.find({
      status: 'held',
      holdExpiresAt: { $gt: new Date() },
    })
      .populate('heldBy', 'name email')
      .populate('event', 'eventCode name')
      .populate('showtime', 'theatreName startsAt')
      .sort({ holdExpiresAt: 1 })
      .lean()
      .exec();

    return {
      bookings,
      activeHolds,
    };
  },

  async getAdminAnalytics({ fromDate = '', toDate = '' } = {}) {
    const now = new Date();
    await seatRepository.releaseExpiredHolds(null, now);

    const bookingDateFilter = {};
    if (fromDate) bookingDateFilter.$gte = new Date(fromDate);
    if (toDate) bookingDateFilter.$lte = new Date(toDate);
    const bookingFilter =
      Object.keys(bookingDateFilter).length > 0
        ? { bookedAt: bookingDateFilter }
        : {};

    const [allEvents, allShowtimes, allSeats, allBookings, auditLogs] =
      await Promise.all([
        Event.find({}).lean().exec(),
        Showtime.find({})
          .populate('event', 'eventCode name category')
          .lean()
          .exec(),
        Seat.find({}).lean().exec(),
        Booking.find(bookingFilter)
          .populate('event', 'eventCode name category startsAt')
          .populate('user', 'name email role')
          .lean()
          .exec(),
        AuditLog.find({})
          .populate('actor', 'name email')
          .sort({ createdAt: -1 })
          .limit(25)
          .lean()
          .exec(),
      ]);

    const allUsers = await User.find({})
      .select('name email role isActive createdAt')
      .lean()
      .exec();

    const totalMovies = allEvents.filter((e) => e.category === 'movie').length;
    const upcomingEvents = allEvents.filter(
      (event) => new Date(event.startsAt) > now
    ).length;

    let availableSeats = 0;
    let bookedSeats = 0;
    let heldSeats = 0;
    let blockedSeats = 0;

    for (const s of allSeats) {
      if (s.status === 'available') availableSeats += 1;
      else if (s.status === 'booked') bookedSeats += 1;
      else if (s.status === 'held') heldSeats += 1;
      else if (s.status === 'blocked') blockedSeats += 1;
    }

    const totalTheatreSeats =
      allSeats.length > 0
        ? allSeats.length
        : allEvents.reduce((sum, e) => sum + (e.totalSeats ?? e.availableSeats ?? 0), 0);

    if (allSeats.length === 0) {
      availableSeats = allEvents.reduce(
        (sum, e) => sum + (e.availableSeats || 0),
        0
      );
    }

    let confirmedBookings = 0;
    let cancelledBookings = 0;
    let totalTicketsSold = 0;
    let totalRevenue = 0;

    const dailyMap = new Map();
    const weeklyMap = new Map();
    const monthlyMap = new Map();
    const movieMap = new Map();
    const showtimeMap = new Map();
    const userActivityMap = new Map();

    for (const b of allBookings) {
      if (b.status === 'confirmed') {
        confirmedBookings += 1;
        totalTicketsSold += b.tickets || 0;
        totalRevenue += b.totalPrice || 0;
      } else if (b.status === 'cancelled') {
        cancelledBookings += 1;
      }

      const d = new Date(b.bookedAt || b.createdAt);
      const dayKey = d.toISOString().slice(0, 10);
      const weekKey = getIsoWeekKey(d);
      const monthKey = d.toISOString().slice(0, 7);

      const incBucket = (map, key) => {
        const cur = map.get(key) || { label: key, bookings: 0, tickets: 0, revenue: 0 };
        cur.bookings += 1;
        if (b.status === 'confirmed') {
          cur.tickets += b.tickets || 0;
          cur.revenue = Math.round((cur.revenue + (b.totalPrice || 0)) * 100) / 100;
        }
        map.set(key, cur);
      };

      incBucket(dailyMap, dayKey);
      incBucket(weeklyMap, weekKey);
      incBucket(monthlyMap, monthKey);

      const evName = b.event?.name || b.eventSnapshot?.name || 'Event';
      incBucket(movieMap, evName);

      if (b.user?.role !== 'admin') {
        const userId = b.user?._id?.toString();
        if (userId) {
          const activity = userActivityMap.get(userId) || {
            userId,
            name: b.user.name,
            email: b.user.email,
            bookingCount: 0,
            tickets: 0,
            lastBookingAt: null,
          };
          activity.bookingCount += 1;
          if (b.status === 'confirmed') activity.tickets += b.tickets || 0;
          const bookedAt = new Date(b.bookedAt || b.createdAt);
          if (
            !activity.lastBookingAt ||
            bookedAt > new Date(activity.lastBookingAt)
          ) {
            activity.lastBookingAt = bookedAt;
          }
          userActivityMap.set(userId, activity);
        }
      }

      if (b.showtime) {
        incBucket(showtimeMap, b.showtime.toString());
      }
    }

    const occupancyByShowtime = allShowtimes.map((st) => {
      const stSeats = allSeats.filter(
        (s) => s.showtime.toString() === st._id.toString()
      );
      const stTotal = stSeats.length || st.totalSeats || 0;
      const stBooked = stSeats.filter((s) => s.status === 'booked').length;
      const stHeld = stSeats.filter((s) => s.status === 'held').length;
      const stBlocked = stSeats.filter((s) => s.status === 'blocked').length;
      const stAvailable = stSeats.filter((s) => s.status === 'available').length;
      const occupancyPct =
        stTotal > 0 ? Math.round((stBooked / stTotal) * 1000) / 10 : 0;

      const stBookingStats = showtimeMap.get(st._id.toString()) || {
        bookings: 0,
        tickets: 0,
        revenue: 0,
      };

      return {
        showtimeId: st._id.toString(),
        eventName: st.event?.name || 'Event',
        eventCode: st.event?.eventCode || '',
        theatreName: st.theatreName,
        startsAt: st.startsAt,
        totalSeats: stTotal,
        availableSeats: stAvailable,
        bookedSeats: stBooked,
        heldSeats: stHeld,
        blockedSeats: stBlocked,
        occupancyPct,
        bookings: stBookingStats.bookings,
        ticketsSold: stBookingStats.tickets,
      };
    });

    const seatOccupancyPct =
      totalTheatreSeats > 0
        ? Math.round((bookedSeats / totalTheatreSeats) * 1000) / 10
        : 0;

    const registrationMap = new Map();
    const from = fromDate ? new Date(fromDate) : null;
    const to = toDate ? new Date(toDate) : null;
    let newRegistrations = 0;
    for (const user of allUsers) {
      const createdAt = new Date(user.createdAt);
      if (
        Number.isNaN(createdAt.getTime()) ||
        (from && createdAt < from) ||
        (to && createdAt > to)
      ) {
        continue;
      }
      newRegistrations += 1;
      const month = createdAt.toISOString().slice(0, 7);
      registrationMap.set(month, (registrationMap.get(month) || 0) + 1);
    }

    const activeUsers = allUsers.filter((user) => user.isActive !== false).length;
    const mostActiveUsers = Array.from(userActivityMap.values())
      .sort(
        (a, b) =>
          b.bookingCount - a.bookingCount ||
          b.tickets - a.tickets ||
          a.name.localeCompare(b.name)
      )
      .slice(0, 10);

    return {
      stats: {
        totalEvents: allEvents.length,
        upcomingEvents,
        completedEvents: allEvents.length - upcomingEvents,
        totalMovies,
        totalShowtimes: allShowtimes.length,
        totalTheatreSeats,
        availableSeats,
        bookedSeats,
        heldSeats,
        blockedSeats,
        totalBookings: allBookings.length,
        confirmedBookings,
        cancelledBookings,
        totalTicketsSold,
        seatOccupancyPct,
        totalRevenue: Math.round(totalRevenue * 100) / 100,
        totalUsers: allUsers.length,
        activeUsers,
        inactiveUsers: allUsers.length - activeUsers,
        newRegistrations,
      },
      dailyBookings: Array.from(dailyMap.values()).sort((a, b) =>
        a.label.localeCompare(b.label)
      ),
      weeklyBookings: Array.from(weeklyMap.values()).sort((a, b) =>
        a.label.localeCompare(b.label)
      ),
      monthlyBookings: Array.from(monthlyMap.values()).sort((a, b) =>
        a.label.localeCompare(b.label)
      ),
      movieWiseBookings: Array.from(movieMap.values()).sort(
        (a, b) => b.tickets - a.tickets
      ),
      showtimeWiseBookings: occupancyByShowtime,
      occupancyByShowtime,
      statusDistribution: {
        confirmed: confirmedBookings,
        cancelled: cancelledBookings,
      },
      userGrowth: Array.from(registrationMap, ([label, registrations]) => ({
        label,
        registrations,
      })).sort((a, b) => a.label.localeCompare(b.label)),
      mostActiveUsers,
      auditLogs,
    };
  },

  async getAdminSettings(adminUserId) {
    const [settings, adminUser] = await Promise.all([
      Setting.getPlatformSettings(),
      User.findById(adminUserId).select('name email role').lean().exec(),
    ]);

    if (!adminUser) {
      throw new ApiError(404, 'Admin account not found');
    }

    return {
      settings,
      adminProfile: {
        id: adminUser._id.toString(),
        name: adminUser.name,
        email: adminUser.email,
        role: adminUser.role,
      },
    };
  },

  async updateAdminSettings(adminUserId, payload = {}) {
    const adminUser = await User.findById(adminUserId)
      .select('+passwordHash')
      .exec();
    if (!adminUser) {
      throw new ApiError(404, 'Admin account not found');
    }

    const updatedFields = [];

    if (payload.newPassword) {
      const validCurrent = await bcrypt.compare(
        payload.currentPassword || '',
        adminUser.passwordHash
      );
      if (!validCurrent) {
        throw new ApiError(401, 'Current password is incorrect');
      }
      adminUser.passwordHash = await bcrypt.hash(payload.newPassword, 10);
      updatedFields.push('password');
    }

    if (payload.adminName && payload.adminName !== adminUser.name) {
      adminUser.name = payload.adminName.trim();
      updatedFields.push('adminName');
    }

    if (payload.adminEmail) {
      const normalizedEmail = payload.adminEmail.trim().toLowerCase();
      if (normalizedEmail !== adminUser.email) {
        const conflict = await User.findOne({
          email: normalizedEmail,
          _id: { $ne: adminUser._id },
        })
          .lean()
          .exec();
        if (conflict) {
          throw new ApiError(409, 'Email is already registered');
        }
        adminUser.email = normalizedEmail;
        updatedFields.push('adminEmail');
      }
    }

    if (
      updatedFields.includes('password') ||
      updatedFields.includes('adminName') ||
      updatedFields.includes('adminEmail')
    ) {
      await adminUser.save();
    }

    const settingUpdate = {};
    for (const key of [
      'maxTicketsPerBooking',
      'seatHoldDurationMinutes',
      'defaultEventVisibility',
      'allowNewRegistrations',
    ]) {
      if (payload[key] !== undefined) {
        settingUpdate[key] = payload[key];
        updatedFields.push(key);
      }
    }

    let settingDoc;
    if (Object.keys(settingUpdate).length > 0) {
      settingDoc = await Setting.findOneAndUpdate(
        { key: 'platform' },
        { $set: settingUpdate, $setOnInsert: { key: 'platform' } },
        { new: true, upsert: true, runValidators: true }
      )
        .lean()
        .exec();
    } else {
      settingDoc = await Setting.getPlatformSettings();
    }

    await AuditLog.create({
      actor: adminUser._id,
      action: 'SETTINGS_UPDATED',
      targetType: 'setting',
      targetId: 'platform',
      details: { updatedFields },
    });

    return {
      settings: {
        maxTicketsPerBooking: settingDoc.maxTicketsPerBooking ?? 10,
        seatHoldDurationMinutes: settingDoc.seatHoldDurationMinutes ?? 5,
        defaultEventVisibility: settingDoc.defaultEventVisibility || 'published',
        allowNewRegistrations: settingDoc.allowNewRegistrations !== false,
      },
      adminProfile: {
        id: adminUser._id.toString(),
        name: adminUser.name,
        email: adminUser.email,
        role: adminUser.role,
      },
    };
  },
};

export default adminService;
