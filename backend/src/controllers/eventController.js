import asyncHandler from '../utils/asyncHandler.js';
import eventService from '../services/eventService.js';

export const createEvent = asyncHandler(async (req, res) => {
  const event = await eventService.createEvent(req.body);

  res.status(201).json({
    success: true,
    message: 'Event created successfully',
    data: { event },
  });
});

export const listUpcomingEvents = asyncHandler(async (req, res) => {
  const result = await eventService.listUpcomingEvents(req.query);

  res.status(200).json({
    success: true,
    message: 'Upcoming events retrieved',
    data: result,
  });
});

export const searchUpcomingEvents = asyncHandler(async (req, res) => {
  const result = await eventService.searchUpcomingEvents(req.query);

  res.status(200).json({
    success: true,
    message: 'Matching upcoming events retrieved',
    data: result,
  });
});

export const getEventById = asyncHandler(async (req, res) => {
  const event = await eventService.getEventById(req.params.id);

  res.status(200).json({
    success: true,
    message: 'Event retrieved',
    data: { event },
  });
});

export const updateEvent = asyncHandler(async (req, res) => {
  const event = await eventService.updateEvent(req.params.id, req.body);

  res.status(200).json({
    success: true,
    message: 'Event updated successfully',
    data: { event },
  });
});

export const deleteEvent = asyncHandler(async (req, res) => {
  const event = await eventService.deleteEvent(req.params.id);

  res.status(200).json({
    success: true,
    message: 'Event deleted successfully',
    data: { event },
  });
});

export const addSeats = asyncHandler(async (req, res) => {
  const event = await eventService.addSeats(req.params.id, req.body.seats);

  res.status(200).json({
    success: true,
    message: 'Seats added successfully',
    data: { event },
  });
});
