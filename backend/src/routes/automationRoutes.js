import { Router } from "express";
import { config } from "../config.js";
import { readLogs } from "../logger.js";
import { runSlotFillingAutomation } from "../services/slotFillerService.js";

const router = Router();

router.post("/run", async (req, res, next) => {
  try {
    const {
      providerName = config.defaultProvider,
      secondWaveDelayMinutes = config.defaultSecondWaveDelayMinutes,
      firstWaveCount = config.defaultFirstWaveTargetCount,
    } = req.body ?? {};

    const result = await runSlotFillingAutomation({
      providerName,
      firstWaveCount: Number(firstWaveCount) || config.defaultFirstWaveTargetCount,
      secondWaveDelayMinutes:
        Number(secondWaveDelayMinutes) || config.defaultSecondWaveDelayMinutes,
    });
    res.json(result);
  } catch (error) {
    next(error);
  }
});

router.get("/logs", async (req, res, next) => {
  try {
    const requestedLimit = Number(req.query.limit ?? 200);
    const limit = Number.isFinite(requestedLimit) ? requestedLimit : 200;
    const logs = await readLogs(limit);
    res.json({ logs });
  } catch (error) {
    next(error);
  }
});

export default router;
