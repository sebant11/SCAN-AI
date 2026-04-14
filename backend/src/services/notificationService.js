import { logger } from "../logger.js";
import { config } from "../config.js";

function destinationForChannel(channel, client) {
  if (channel === "sms") return client.contact?.phone || null;
  if (channel === "email") return client.contact?.email || null;
  return client.clientId;
}

function buildNotificationMessage(client, slot, waveName) {
  return `Wave ${waveName}: Hi ${client.clientName}, an open ${
    slot.serviceType
  } slot is available on ${new Date(slot.startTime).toLocaleString()} - ${
    slot.endTime ? new Date(slot.endTime).toLocaleTimeString() : "TBD"
  }.`;
}

export async function sendNotificationWave({
  slot,
  providerName,
  waveName,
  clients,
  targetClientIds,
  channels = config.defaultNotificationChannels,
}) {
  const notifications = [];

  for (const client of clients) {
    for (const channel of channels) {
      notifications.push({
        providerName,
        slotId: slot.id,
        wave: waveName,
        channel,
        clientId: client.clientId,
        clientName: client.clientName,
        destination: destinationForChannel(channel, client),
        message: buildNotificationMessage(client, slot, waveName),
        status: "queued",
        sentAt: new Date().toISOString(),
      });
    }
  }

  await logger.notification(
    `Sent ${waveName} wave notifications for slot ${slot.id}`,
    {
      providerName,
      slotId: slot.id,
      channels,
      targetedClientIds: targetClientIds,
      totalNotifications: notifications.length,
    }
  );

  return notifications;
}
