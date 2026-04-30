import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { config, deriveEncryptionKey } from "../config.js";

const STORE_PATH = config.connectionStorePath;
const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 16;
const TAG_LENGTH = 16;

function getKey() {
  return deriveEncryptionKey(config.encryptionSecret);
}

function encrypt(text) {
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, getKey(), iv, { authTagLength: TAG_LENGTH });
  const encrypted = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    iv: iv.toString("hex"),
    tag: tag.toString("hex"),
    data: encrypted.toString("hex"),
  };
}

function decrypt(payload) {
  const decipher = crypto.createDecipheriv(
    ALGORITHM,
    getKey(),
    Buffer.from(payload.iv, "hex"),
    { authTagLength: TAG_LENGTH },
  );
  decipher.setAuthTag(Buffer.from(payload.tag, "hex"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(payload.data, "hex")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

async function ensureStoreFile() {
  await fs.mkdir(path.dirname(STORE_PATH), { recursive: true });
  try {
    await fs.access(STORE_PATH);
  } catch {
    await fs.writeFile(STORE_PATH, JSON.stringify({ providers: {} }, null, 2), "utf8");
  }
}

async function readStore() {
  await ensureStoreFile();
  const raw = await fs.readFile(STORE_PATH, "utf8");
  return JSON.parse(raw);
}

async function writeStore(store) {
  await ensureStoreFile();
  await fs.writeFile(STORE_PATH, JSON.stringify(store, null, 2), "utf8");
}

export async function saveProviderConnection({
  providerName,
  apiKey,
  baseUrl = "",
  metadata = {},
  refreshToken = "",
}) {
  const store = await readStore();
  store.providers[providerName] = {
    encryptedApiKey: encrypt(apiKey),
    encryptedRefreshToken: refreshToken ? encrypt(refreshToken) : undefined,
    baseUrl,
    metadata,
    connectedAt: new Date().toISOString(),
  };
  await writeStore(store);
}

export async function getProviderConnection(providerName) {
  const store = await readStore();
  const connection = store.providers[providerName];
  if (!connection?.encryptedApiKey) return null;
  return {
    providerName,
    baseUrl: connection.baseUrl || "",
    connectedAt: connection.connectedAt,
    metadata: connection.metadata || {},
    refreshToken: connection.encryptedRefreshToken
      ? decrypt(connection.encryptedRefreshToken)
      : undefined,
    apiKey: decrypt(connection.encryptedApiKey),
  };
}

export async function listConnections() {
  const store = await readStore();
  return Object.entries(store.providers).map(([providerName, connection]) => ({
    providerName,
    baseUrl: connection.baseUrl || "",
    connectedAt: connection.connectedAt,
    isConnected: Boolean(connection.encryptedApiKey),
  }));
}

export async function removeProviderConnection(providerName) {
  const store = await readStore();
  delete store.providers[providerName];
  await writeStore(store);
}
