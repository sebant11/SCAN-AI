import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import { config } from "./config.js";
import { logger, readLogs } from "./logger.js";
import automationRoutes from "./routes/automationRoutes.js";
import connectionRoutes from "./routes/connectionRoutes.js";
import squareRoutes from "./routes/squareRoutes.js";

dotenv.config();

const app = express();

app.use(cors());
app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

app.get("/api/logs", async (req, res) => {
  const limitRaw = Number(req.query.limit ?? 100);
  const limit = Number.isFinite(limitRaw) ? Math.max(1, Math.min(500, limitRaw)) : 100;
  const logs = await readLogs(limit);
  res.json({ logs });
});

app.use("/api/connection", connectionRoutes);
app.use("/api/automation", automationRoutes);
app.use("/api/square", squareRoutes);

app.use((err, _req, res, _next) => {
  void logger.error("Unhandled server error", { message: err.message, stack: err.stack });
  res.status(500).json({ error: "Internal server error" });
});

app.listen(config.port, async () => {
  await logger.system("Backend started", { port: config.port });
});
