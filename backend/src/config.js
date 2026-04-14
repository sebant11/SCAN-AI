import crypto from "node:crypto";
import path from "node:path";
import dotenv from "dotenv";

dotenv.config();

const defaultSecret = "local-dev-secret-change-me";
const projectRoot = process.cwd();
const dataDir = path.resolve(projectRoot, "data");
const logDir = path.resolve(projectRoot, "logs");

export const config = {
  port: Number(process.env.PORT || 4000),
  encryptionSecret: process.env.CONNECTION_SECRET || defaultSecret,
  defaultProvider: process.env.DEFAULT_PROVIDER || "mock",
  defaultSecondWaveDelayMinutes: Number(process.env.SECOND_WAVE_DELAY_MINUTES || 30),
  defaultFirstWaveTargetCount: Number(process.env.FIRST_WAVE_TARGET_COUNT || 3),
  defaultNotificationChannels: ["sms", "email", "in-app"],
  dataDir,
  logDir,
  connectionStorePath: path.resolve(dataDir, "connection-store.json"),
};

export function deriveEncryptionKey(secret = config.encryptionSecret) {
  return crypto.createHash("sha256").update(secret).digest();
}
