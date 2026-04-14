function hourPart(isoString) {
  return new Date(isoString).getHours();
}

function dayPart(isoString) {
  return new Date(isoString).getDay();
}

export function rankClientsForSlot(slot, clients, historicalBookings) {
  const slotHour = hourPart(slot.startTime);
  const slotDay = dayPart(slot.startTime);

  const scoreByClient = new Map();

  for (const client of clients) {
    scoreByClient.set(client.clientId, {
      clientId: client.clientId,
      clientName: client.name,
      contact: client.contact,
      score: 0,
      reasons: [],
    });
  }

  for (const booking of historicalBookings) {
    const row = scoreByClient.get(booking.clientId);
    if (!row) continue;

    let bookingScore = 1;
    const bookingHour = hourPart(booking.startTime);
    const bookingDay = dayPart(booking.startTime);

    if (booking.serviceType === slot.serviceType) {
      bookingScore += 4;
      row.reasons.push("same service type");
    }
    if (bookingDay === slotDay) {
      bookingScore += 3;
      row.reasons.push("same day");
    }
    if (bookingHour === slotHour) {
      bookingScore += 2;
      row.reasons.push("same hour");
    }

    row.score += bookingScore;
  }

  return [...scoreByClient.values()]
    .map((item) => ({
      ...item,
      reasons: [...new Set(item.reasons)],
    }))
    .sort((a, b) => b.score - a.score);
}
