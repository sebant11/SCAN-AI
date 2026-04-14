import { logger } from "../logger.js";

export async function parseSchedule(schedulePayload = { slots: [] }) {
  const allSlots = Array.isArray(schedulePayload.slots) ? schedulePayload.slots : [];
  const bookedSlots = allSlots.filter((slot) => slot.status === "booked");
  const openSlots = allSlots.filter((slot) => slot.status === "open");

  await logger.scan("Schedule parsed", {
    totalSlots: allSlots.length,
    bookedSlots: bookedSlots.length,
    openSlots: openSlots.length,
  });

  return {
    bookedSlots,
    openSlots,
    totalSlots: allSlots.length,
  };
}

export function slotStillOpen(schedulePayload = { slots: [] }, slotId) {
  const slot = (schedulePayload.slots || []).find((candidate) => candidate.id === slotId);
  return slot?.status === "open";
}
