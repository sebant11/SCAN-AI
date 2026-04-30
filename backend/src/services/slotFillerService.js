import { logger } from "../logger.js";
import { createProvider } from "../providers/providerFactory.js";
import { getProviderConnection } from "../storage/secureStore.js";
import { parseSchedule, slotStillOpen } from "./scannerService.js";
import { rankClientsForSlot } from "./matchingService.js";
import { findOverdueClients } from "./overdueService.js";
import { sendNotificationWave } from "./notificationService.js";

const waveTimers = new Map();

function clearWaveTimer(slotId) {
  const existing = waveTimers.get(slotId);
  if (!existing) return;
  clearTimeout(existing);
  waveTimers.delete(slotId);
}

function enrichTargets(rankedClients, overdueClients, targetCount) {
  const overdueByClientId = new Map(overdueClients.map((item) => [item.clientId, item]));

  return rankedClients
    .filter((item) => overdueByClientId.has(item.clientId))
    .map((item) => ({
      ...item,
      overdueProfile: overdueByClientId.get(item.clientId),
    }))
    .slice(0, targetCount);
}

function scheduleSecondWave({
  providerName,
  provider,
  slot,
  delayMs,
  channels,
  firstWaveClientIds,
  allOverdueRanked,
}) {
  clearWaveTimer(slot.id);

  const timer = setTimeout(async () => {
    try {
      const refreshedSchedule = await provider.fetchSchedule();
      if (!slotStillOpen(refreshedSchedule, slot.id)) {
        await logger.notification("Second wave skipped because slot is no longer open", {
          providerName,
          slotId: slot.id,
        });
        return;
      }

      const secondWaveTargets = allOverdueRanked.filter(
        (client) => !firstWaveClientIds.has(client.clientId),
      );

      await sendNotificationWave({
        providerName,
        slot,
        waveName: "second",
        channels,
        clients: secondWaveTargets,
      });
    } catch (error) {
      await logger.error("Second wave execution failed", {
        providerName,
        slotId: slot.id,
        error: error.message,
      });
    } finally {
      waveTimers.delete(slot.id);
    }
  }, delayMs);

  waveTimers.set(slot.id, timer);
}

export async function runSlotFillingAutomation({
  providerName,
  firstWaveCount = 3,
  secondWaveDelayMinutes = 30,
  channels = ["sms", "email", "in-app"],
}) {
  const connection =
    (await getProviderConnection(providerName)) ?? {
      providerName,
      apiKey: "mock-api-key",
      baseUrl: "",
    };

  const provider = createProvider(connection);
  const [schedule, clients, historicalBookings] = await Promise.all([
    provider.fetchSchedule(),
    provider.fetchClients(),
    provider.fetchHistoricalBookings(),
  ]);

  const parsed = await parseSchedule(schedule);
  await logger.scan("Scanned schedule from provider", {
    providerName,
    totalSlots: parsed.totalSlots,
    openSlots: parsed.openSlots.length,
    bookedSlots: parsed.bookedSlots.length,
  });

  const overdueClients = findOverdueClients(clients);
  const slotOutcomes = [];
  const delayMs = Math.max(1, Number(secondWaveDelayMinutes)) * 60 * 1000;

  for (const slot of parsed.openSlots) {
    const rankedClients = rankClientsForSlot(slot, clients, historicalBookings);
    const overdueRanked = enrichTargets(rankedClients, overdueClients, Number.MAX_SAFE_INTEGER);
    const firstWaveTargets = overdueRanked.slice(0, firstWaveCount);

    if (firstWaveTargets.length > 0) {
      await sendNotificationWave({
        providerName,
        slot,
        waveName: "first",
        channels,
        clients: firstWaveTargets,
      });

      scheduleSecondWave({
        providerName,
        provider,
        slot,
        delayMs,
        channels,
        firstWaveClientIds: new Set(firstWaveTargets.map((client) => client.clientId)),
        allOverdueRanked: overdueRanked,
      });
    }

    await logger.targeting("Computed targeted overdue clients for open slot", {
      providerName,
      slotId: slot.id,
      totalRanked: rankedClients.length,
      overdueCandidates: overdueRanked.length,
      firstWaveTargets: firstWaveTargets.map((client) => client.clientId),
    });

    slotOutcomes.push({
      slot,
      rankedClients,
      overdueCandidates: overdueRanked,
      firstWaveTargets,
      secondWaveScheduled: firstWaveTargets.length > 0,
      secondWaveDelayMinutes,
    });
  }

  return {
    providerName,
    scannedAt: new Date().toISOString(),
    totalSlots: parsed.totalSlots,
    openSlots: parsed.openSlots,
    bookedSlots: parsed.bookedSlots,
    overdueClients,
    slotOutcomes,
  };
}
