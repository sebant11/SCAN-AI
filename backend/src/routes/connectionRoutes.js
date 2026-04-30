import { Router } from "express";
import { config } from "../config.js";
import { createProvider } from "../providers/providerFactory.js";
import {
  getProviderConnection,
  listConnections,
  removeProviderConnection,
  saveProviderConnection,
} from "../storage/secureStore.js";
import { logger } from "../logger.js";

const router = Router();

router.get("/status", async (_req, res, next) => {
  try {
    const connections = await listConnections();
    res.json({ connectedProviders: connections });
  } catch (error) {
    next(error);
  }
});

router.post("/connect", async (req, res, next) => {
  try {
    const { providerName = config.defaultProvider, apiKey, baseUrl = "" } = req.body ?? {};
    if (!apiKey || typeof apiKey !== "string" || apiKey.trim().length < 6) {
      return res.status(400).json({ error: "A valid API key is required." });
    }

    await saveProviderConnection({
      providerName,
      apiKey: apiKey.trim(),
      baseUrl: baseUrl.trim(),
    });

    const connection = await getProviderConnection(providerName);
    const provider = createProvider(connection);
    const validation = await provider.validateConnection();

    if (!validation.ok) {
      await removeProviderConnection(providerName);
      await logger.connection("API key validation failed", { providerName });
      return res.status(401).json({ error: "Unable to connect with the provided key." });
    }

    await logger.connection("API connected", {
      providerName,
      baseUrl: baseUrl.trim() || null,
    });

    return res.json({
      connected: true,
      providerName,
      connectedAt: connection.connectedAt,
    });
  } catch (error) {
    next(error);
  }
});

router.delete("/:providerName", async (req, res, next) => {
  try {
    const { providerName } = req.params;
    await removeProviderConnection(providerName);
    await logger.connection("API disconnected", { providerName });
    res.json({ connected: false, providerName });
  } catch (error) {
    next(error);
  }
});

export default router;
