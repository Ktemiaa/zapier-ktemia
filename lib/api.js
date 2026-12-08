'use strict';

/**
 * Calls to the Ktemia API, with the 30-second Zapier limit in mind.
 *
 * Zapier stops a step after 30 seconds, counting every request and all code.
 * Each step gets a deadline (BUDGET_MS from its start) and every request is
 * given only the time left, so a slow search fails with a clear message
 * instead of being cut off mid-request.
 */

const BASE_URL = 'https://api.ktemia.com';
const BUDGET_MS = 27000;
const KEYS_URL = 'https://app.ktemia.com/api-keys';
const PRICING_URL = 'https://www.ktemia.com/pricing/';

const deadline = () => Date.now() + BUDGET_MS;
const remaining = (until) => until - Date.now();

/** Plain-language next step for the error codes a Zap user can act on. */
const HINTS = {
  MISSING_API_KEY: `Reconnect your Ktemia account with an API key from ${KEYS_URL}.`,
  INVALID_API_KEY: `Reconnect your Ktemia account with a valid API key from ${KEYS_URL}.`,
  KEY_REVOKED: `This API key was revoked. Create a new one at ${KEYS_URL} and reconnect.`,
  QUOTA_EXCEEDED: `The monthly request quota is used up. It resets at the start of the next billing month, or upgrade at ${PRICING_URL}.`,
  SEARCH_EXPIRED: 'Search tokens last 60 minutes. Run the search step again.',
  INVALID_SEARCH_TOKEN: 'Map the Search Token (or Next Page Token) from an earlier Ktemia step.',
  DATE_IN_PAST: 'Use a date from today onwards.',
};

function apiError(z, status, body) {
  const error = body && typeof body === 'object' ? body.error : undefined;
  const code = (error && error.code) || (status >= 500 ? 'UPSTREAM_ERROR' : 'REQUEST_FAILED');
  const message = (error && error.message) || `Ktemia API returned HTTP ${status}`;
  const hint = HINTS[code] || (error && error.param ? `Check the "${error.param}" field.` : '');
  return new z.errors.Error(hint ? `${message} ${hint}` : message, code, status);
}

/**
 * GET or POST to the API. Returns the parsed body, or `null` when the API
 * answers with one of `emptyCodes` (for example NO_RESULTS).
 */
async function call(z, { method = 'GET', path, params, body, until, emptyCodes = [] }) {
  const left = remaining(until);
  if (left < 1500) {
    throw new z.errors.Error(
      'Not enough time left in this Zapier step to call Ktemia. Split the work into two steps.',
      'STEP_TIME_LIMIT',
      408,
    );
  }

  let response;
  try {
    response = await z.request({
      method,
      url: `${BASE_URL}${path}`,
      params,
      body,
      timeout: left - 500,
      redirect: 'manual', // the API key must never follow a redirect to another host
      skipThrowForStatus: true,
    });
  } catch (err) {
    if (/timeout|aborted/i.test(String(err && err.message))) {
      throw new z.errors.Error(
        'Ktemia was still searching when this Zapier step ran out of time (Zapier allows 30 seconds). Round trips take the longest. Try again, or search two one-way flights instead.',
        'STEP_TIME_LIMIT',
        408,
      );
    }
    throw err;
  }

  const data = response.data !== undefined ? response.data : safeJson(response.content);
  if (response.status >= 200 && response.status < 300) return data || {};

  const code = data && data.error && data.error.code;
  if (code && emptyCodes.includes(code)) return null;

  if (response.status === 429 && code !== 'QUOTA_EXCEEDED') {
    const retryAfter = Number(response.getHeader && response.getHeader('retry-after')) || 5;
    throw new z.errors.ThrottledError('Ktemia rate limit reached. Zapier will retry this step.', retryAfter);
  }
  throw apiError(z, response.status, data);
}

function safeJson(text) {
  try {
    return JSON.parse(text);
  } catch (e) {
    return undefined;
  }
}

module.exports = { BASE_URL, BUDGET_MS, call, deadline, remaining };
