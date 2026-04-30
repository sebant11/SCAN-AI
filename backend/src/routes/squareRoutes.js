import crypto from "node:crypto";
import { Router } from "express";
import { config } from "../config.js";
import { logger } from "../logger.js";
import { saveProviderConnection } from "../storage/secureStore.js";

const router = Router();

const SQUARE_URLS = {
  sandbox: {
    authorize: "https://connect.squareupsandbox.com/oauth2/authorize",
    token: "https://connect.squareupsandbox.com/oauth2/token",
    apiBaseUrl: "https://connect.squareupsandbox.com",
  },
  production: {
    authorize: "https://connect.squareup.com/oauth2/authorize",
    token: "https://connect.squareup.com/oauth2/token",
    apiBaseUrl: "https://connect.squareup.com",
  },
};

function getSquareEnvironment() {
  return config.square.environment === "production" ? "production" : "sandbox";
}

function getSquareUrls() {
  return SQUARE_URLS[getSquareEnvironment()];
}

function requireSquareConfig() {
  const missing = [];
  if (!config.square.applicationId) missing.push("SQUARE_APPLICATION_ID");
  if (!config.square.applicationSecret) missing.push("SQUARE_APPLICATION_SECRET");
  if (!config.square.redirectUri) missing.push("SQUARE_REDIRECT_URI or APP_BASE_URL");
  return missing;
}

function buildStatePayload(returnTo) {
  const payload = {
    nonce: crypto.randomBytes(16).toString("hex"),
    returnTo: typeof returnTo === "string" ? returnTo : "",
  };
  return Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
}

function parseStatePayload(state) {
  if (!state || typeof state !== "string") return {};
  try {
    return JSON.parse(Buffer.from(state, "base64url").toString("utf8"));
  } catch {
    return {};
  }
}

function redactToken(value) {
  if (!value || typeof value !== "string") return null;
  if (value.length <= 8) return "[REDACTED]";
  return `${value.slice(0, 4)}...${value.slice(-4)}`;
}

function getSafeRedirectUrl(returnTo) {
  const configuredUrl = config.square.successRedirectUrl;
  if (!returnTo) return configuredUrl;

  if (returnTo.startsWith("/")) {
    const origin = new URL(config.square.redirectUri).origin;
    return new URL(returnTo, origin).toString();
  }

  if (!configuredUrl) return "";

  try {
    const target = new URL(returnTo);
    const configured = new URL(configuredUrl);
    return target.origin === configured.origin ? target.toString() : configuredUrl;
  } catch {
    return configuredUrl;
  }
}

async function exchangeAuthorizationCode(code) {
  const response = await fetch(getSquareUrls().token, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Square-Version": "2024-06-04",
    },
    body: JSON.stringify({
      client_id: config.square.applicationId,
      client_secret: config.square.applicationSecret,
      code,
      grant_type: "authorization_code",
      redirect_uri: config.square.redirectUri,
    }),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = payload.errors?.[0]?.detail || payload.message || "Square OAuth token exchange failed.";
    const error = new Error(detail);
    error.status = response.status;
    throw error;
  }

  return payload;
}

router.get("/connect", async (req, res, next) => {
  try {
    const missing = requireSquareConfig();
    if (missing.length > 0) {
      await logger.connection("Square OAuth configuration missing", { missing });
      return res.status(500).json({
        error: "Square OAuth is not configured.",
        missing,
      });
    }

    const authorizeUrl = new URL(getSquareUrls().authorize);
    authorizeUrl.searchParams.set("client_id", config.square.applicationId);
    authorizeUrl.searchParams.set("scope", config.square.scopes.join(" "));
    authorizeUrl.searchParams.set("session", "false");
    authorizeUrl.searchParams.set("state", buildStatePayload(req.query.returnTo));
    authorizeUrl.searchParams.set("redirect_uri", config.square.redirectUri);

    await logger.connection("Square OAuth authorization started", {
      environment: getSquareEnvironment(),
      scopes: config.square.scopes,
    });

    return res.redirect(authorizeUrl.toString());
  } catch (error) {
    next(error);
  }
});

router.get("/callback", async (req, res, next) => {
  try {
    const { code, error, error_description: errorDescription, state } = req.query;
    const statePayload = parseStatePayload(state);

    if (error) {
      await logger.connection("Square OAuth authorization declined", {
        error,
        errorDescription,
      });
      return res.status(400).json({
        connected: false,
        providerName: "square",
        error: errorDescription || error,
      });
    }

    if (!code || typeof code !== "string") {
      return res.status(400).json({
        connected: false,
        providerName: "square",
        error: "Square OAuth callback did not include an authorization code.",
      });
    }

    const token = await exchangeAuthorizationCode(code);
    await logger.connection("Square OAuth access token received", {
      accessToken: redactToken(token.access_token),
      tokenType: token.token_type || null,
      expiresAt: token.expires_at || null,
    });

    await saveProviderConnection({
      providerName: "square",
      apiKey: token.access_token,
      baseUrl: getSquareUrls().apiBaseUrl,
      refreshToken: token.refresh_token,
      metadata: {
        environment: getSquareEnvironment(),
        merchantId: token.merchant_id,
        tokenType: token.token_type,
        expiresAt: token.expires_at,
        scopes: config.square.scopes,
      },
    });

    await logger.connection("Square API connected", {
      environment: getSquareEnvironment(),
      merchantId: token.merchant_id || null,
      expiresAt: token.expires_at || null,
    });

    const redirectUrl = getSafeRedirectUrl(statePayload.returnTo);
    if (redirectUrl) {
      const target = new URL(redirectUrl);
      target.searchParams.set("provider", "square");
      target.searchParams.set("connected", "true");
      return res.redirect(target.toString());
    }

    return res.json({
      connected: true,
      providerName: "square",
      merchantId: token.merchant_id || null,
      expiresAt: token.expires_at || null,
    });
  } catch (error) {
    await logger.connection("Square OAuth callback failed", {
      message: error.message,
      status: error.status || null,
    });
    next(error);
  }
});

export default router;
