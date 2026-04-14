function toDayTimestamp(isoDate) {
  const parsed = new Date(isoDate);
  parsed.setHours(0, 0, 0, 0);
  return parsed.getTime();
}

function average(values) {
  if (!values.length) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

/**
 * Overdue means a client has exceeded their usual booking interval.
 * Cadence is computed from that client's own booking history.
 */
export function findOverdueClients(clients, nowDate = new Date()) {
  const now = new Date(nowDate);
  now.setHours(0, 0, 0, 0);

  return clients
    .map((client) => {
      const history = [...(client.bookingHistory || [])]
        .map((entry) => ({
          ...entry,
          bookingAt: toDayTimestamp(entry.startIso),
        }))
        .sort((a, b) => a.bookingAt - b.bookingAt);

      if (history.length < 2) {
        return {
          clientId: client.clientId,
          clientName: client.name,
          overdue: false,
          cadenceDays: null,
          daysSinceLastBooking: null,
          lastBookingAt: history[history.length - 1]?.startIso || null,
        };
      }

      const intervalsInDays = [];
      for (let index = 1; index < history.length; index += 1) {
        const diffMs = history[index].bookingAt - history[index - 1].bookingAt;
        intervalsInDays.push(diffMs / (1000 * 60 * 60 * 24));
      }

      const cadenceDays = average(intervalsInDays);
      const lastBookingTimestamp = history[history.length - 1].bookingAt;
      const daysSinceLastBooking = (now.getTime() - lastBookingTimestamp) / (1000 * 60 * 60 * 24);
      const overdue = daysSinceLastBooking > cadenceDays;

      return {
        clientId: client.clientId,
        clientName: client.name,
        overdue,
        cadenceDays: Number(cadenceDays.toFixed(2)),
        daysSinceLastBooking: Number(daysSinceLastBooking.toFixed(2)),
        lastBookingAt: history[history.length - 1].startIso,
      };
    })
    .filter((entry) => entry.overdue);
}
