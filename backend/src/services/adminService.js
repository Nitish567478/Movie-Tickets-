import Event, { EVENT_CATEGORIES } from '../models/Event.js';
import Booking from '../models/Booking.js';
import { escapeRegex } from '../validators/eventSchemas.js';

export const adminService = {
  async getDashboardData({ search = '', category = '' } = {}) {
    const now = new Date();

    const [allEvents, allBookings] = await Promise.all([
      Event.find({}).sort({ startsAt: 1, _id: 1 }).lean().exec(),
      Booking.find({})
        .populate('user', 'name email role')
        .populate('event', 'eventCode name venue category startsAt')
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
};

export default adminService;
