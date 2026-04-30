import { BaseSchedulingProvider } from "./baseProvider.js";

function dateIsoFor(dayShift, hour, minute = 0) {
  const base = new Date();
  base.setHours(0, 0, 0, 0);
  base.setDate(base.getDate() + dayShift);
  base.setHours(hour, minute, 0, 0);
  return base.toISOString();
}

function dateAgoIso(daysAgo) {
  const base = new Date();
  base.setHours(0, 0, 0, 0);
  base.setDate(base.getDate() - daysAgo);
  return base.toISOString();
}

export class MockSchedulingProvider extends BaseSchedulingProvider {
  async validateConnection() {
    return {
      ok: typeof this.apiKey === "string" && this.apiKey.trim().length >= 6,
      provider: this.providerName,
    };
  }

  async fetchSchedule() {
    return {
      slots: [
        {
          id: "slot-1",
          start: dateIsoFor(0, 9),
          end: dateIsoFor(0, 10),
          status: "booked",
          serviceType: "consultation",
          clientId: "c1",
        },
        {
          id: "slot-2",
          start: dateIsoFor(0, 10),
          end: dateIsoFor(0, 11),
          status: "open",
          serviceType: "consultation",
          clientId: null,
        },
        {
          id: "slot-3",
          start: dateIsoFor(0, 11),
          end: dateIsoFor(0, 12),
          status: "booked",
          serviceType: "therapy",
          clientId: "c3",
        },
        {
          id: "slot-4",
          start: dateIsoFor(0, 13),
          end: dateIsoFor(0, 14),
          status: "open",
          serviceType: "therapy",
          clientId: null,
        },
        {
          id: "slot-5",
          start: dateIsoFor(1, 10),
          end: dateIsoFor(1, 11),
          status: "open",
          serviceType: "consultation",
          clientId: null,
        },
      ],
    };
  }

  async fetchClients() {
    return [
      {
        clientId: "c1",
        name: "Ava Thompson",
        contact: { email: "ava@example.com", phone: "+15550101" },
        bookingHistory: [
          { startIso: dateAgoIso(84), serviceType: "consultation" },
          { startIso: dateAgoIso(63), serviceType: "consultation" },
          { startIso: dateAgoIso(42), serviceType: "consultation" },
        ],
      },
      {
        clientId: "c2",
        name: "Noah Martinez",
        contact: { email: "noah@example.com", phone: "+15550102" },
        bookingHistory: [
          { startIso: dateAgoIso(28), serviceType: "consultation" },
          { startIso: dateAgoIso(14), serviceType: "consultation" },
          { startIso: dateAgoIso(3), serviceType: "consultation" },
        ],
      },
      {
        clientId: "c3",
        name: "Mia Patel",
        contact: { email: "mia@example.com", phone: "+15550103" },
        bookingHistory: [
          { startIso: dateAgoIso(70), serviceType: "therapy" },
          { startIso: dateAgoIso(49), serviceType: "therapy" },
          { startIso: dateAgoIso(28), serviceType: "therapy" },
        ],
      },
      {
        clientId: "c4",
        name: "Lucas Kim",
        contact: { email: "lucas@example.com", phone: "+15550104" },
        bookingHistory: [
          { startIso: dateAgoIso(45), serviceType: "therapy" },
          { startIso: dateAgoIso(30), serviceType: "therapy" },
          { startIso: dateAgoIso(14), serviceType: "therapy" },
        ],
      },
      {
        clientId: "c5",
        name: "Emma Garcia",
        contact: { email: "emma@example.com", phone: "+15550105" },
        bookingHistory: [
          { startIso: dateAgoIso(56), serviceType: "consultation" },
          { startIso: dateAgoIso(42), serviceType: "consultation" },
          { startIso: dateAgoIso(28), serviceType: "consultation" },
        ],
      },
    ];
  }

  async fetchHistoricalBookings() {
    const clients = await this.fetchClients();
    return clients.flatMap((client) =>
      client.bookingHistory.map((booking) => ({
        clientId: client.clientId,
        startTime: booking.startIso,
        serviceType: booking.serviceType,
      }))
    );
  }
}
