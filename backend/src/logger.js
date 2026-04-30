import fs from "node:fs/promises";
import path from "node:path";
import { config } from "./config.js";

const LOG_FILE = path.resolve(config.logDir, "system.log");

async function ensureLogDir() {
  await fs.mkdir(path.dirname(LOG_FILE), { recursive: true });
}

export async function logEvent(type, message, data = {}) {
  await ensureLogDir();
  const entry = {
    timestamp: new Date().toISOString(),
    type,
    message,
    data,
  };
  await fs.appendFile(LOG_FILE, `${JSON.stringify(entry)}\n`, "utf8");
  return entry;
}

export async function readLogs(limit = 200) {
  try {
    await ensureLogDir();
    const raw = await fs.readFile(LOG_FILE, "utf8");
    return raw
      .split("\n")
      .filter(Boolean)
      .slice(-limit)
      .map((line) => JSON.parse(line));
  } catch {
    return [];
  }
}

export const logger = {
  connection: (message, data) => logEvent("connection", message, data),
  scan: (message, data) => logEvent("scan", message, data),
  targeting: (message, data) => logEvent("targeting", message, data),
  notification: (message, data) => logEvent("notification", message, data),
  error: (message, data) => logEvent("error", message, data),
  system: (message, data) => logEvent("system", message, data),
};
