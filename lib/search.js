'use strict';

const { call, remaining } = require('./api');
const format = require('./format');

/** Time a results read needs; the API serves a page in about 1 to 5 seconds. */
const RESULTS_MIN_MS = 6000;

/**
 * POST /{vertical}/search, then read page 1 if the step has time left.
 * A long search returns its token so a following "Get Results" step can read it.
 */
async function run(z, vertical, body, until) {
  const started = await call(z, { method: 'POST', path: `/${vertical}/search`, body, until, emptyCodes: ['NO_RESULTS'] });
  if (started === null) {
    return { status: 'no_results', searchToken: null, totalResults: 0, resultCount: 0, results: [] };
  }
  const searchToken = started.searchToken;
  if (remaining(until) < RESULTS_MIN_MS) {
    return {
      status: 'search_ready',
      message: 'The search finished, but this Zapier step is out of time. Add a "Get Results" step with this Search Token.',
      searchToken,
      results: [],
    };
  }
  return results(z, vertical, searchToken, until);
}

async function results(z, vertical, token, until) {
  const body = await call(z, {
    path: `/${vertical}/results`,
    params: { token },
    until,
    emptyCodes: ['NO_MORE_RESULTS'],
  });
  if (body === null) return { status: 'no_more_results', searchToken: token, resultCount: 0, results: [] };
  return format.page(vertical, body, token);
}

module.exports = { results, run };
