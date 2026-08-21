#!/usr/bin/env node

/**
 * Verify that the deployed application is reachable, healthy, and serving a
 * non-empty public catalog. Intended for the post-deployment CI step.
 *
 * Required: PRODUCTION_URL=https://example.com
 * Optional: HEALTH_CHECK_ATTEMPTS=12, HEALTH_CHECK_DELAY_MS=10000
 */

const productionUrl = process.env.PRODUCTION_URL?.trim();
const attempts = Number.parseInt(process.env.HEALTH_CHECK_ATTEMPTS || '12', 10);
const delayMs = Number.parseInt(process.env.HEALTH_CHECK_DELAY_MS || '10000', 10);

if (!productionUrl) {
  console.error('PRODUCTION_URL is required for production health verification.');
  process.exit(1);
}

if (!Number.isInteger(attempts) || attempts < 1 || !Number.isInteger(delayMs) || delayMs < 0) {
  console.error('HEALTH_CHECK_ATTEMPTS must be a positive integer and HEALTH_CHECK_DELAY_MS must be zero or greater.');
  process.exit(1);
}

let healthUrl;
try {
  const origin = new URL(productionUrl);
  healthUrl = new URL('/api/health', origin).toString();
} catch {
  console.error('PRODUCTION_URL must be an absolute URL, for example https://example.com.');
  process.exit(1);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function isReady(payload) {
  return payload?.status === 'healthy'
    && payload?.checks?.database?.status === 'healthy'
    && payload?.checks?.catalog?.status === 'healthy'
    && Number.isInteger(payload?.checks?.catalog?.toolCount)
    && payload.checks.catalog.toolCount > 0;
}

async function checkHealth() {
  const response = await fetch(healthUrl, {
    headers: {
      Accept: 'application/json',
      'Cache-Control': 'no-cache',
    },
    cache: 'no-store',
  });

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error(`Health endpoint returned non-JSON response (HTTP ${response.status}).`);
  }

  if (!response.ok || !isReady(payload)) {
    const status = payload?.status ?? 'unknown';
    const catalogStatus = payload?.checks?.catalog?.status ?? 'unknown';
    const toolCount = payload?.checks?.catalog?.toolCount ?? 'unknown';
    throw new Error(
      `Health endpoint is not ready (HTTP ${response.status}; status=${status}; catalog=${catalogStatus}; toolCount=${toolCount}).`,
    );
  }

  return payload;
}

(async () => {
  let latestError;

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const payload = await checkHealth();
      console.log(`Production health check passed on attempt ${attempt}/${attempts}.`);
      console.log(`Catalog readiness confirmed with ${payload.checks.catalog.toolCount} tools.`);
      process.exit(0);
    } catch (error) {
      latestError = error;
      console.warn(`Production health check attempt ${attempt}/${attempts} failed: ${error.message}`);
      if (attempt < attempts) {
        await sleep(delayMs);
      }
    }
  }

  console.error(`Production health verification failed after ${attempts} attempts: ${latestError.message}`);
  process.exit(1);
})();
