'use strict';

/**
 * Real calls to api.ktemia.com through Zapier's test runner. Needs a key:
 *   KTEMIA_API_KEY=... in .env (git-ignored). Each run uses about 6 requests.
 * Skipped when no key is set.
 */

const zapier = require('zapier-platform-core');
const App = require('../index');

const appTester = zapier.createAppTester(App);
zapier.tools.env.inject();

const KEY = process.env.KTEMIA_API_KEY;
const run = KEY ? describe : describe.skip;
const inDays = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
const authData = { apiKey: KEY };

run('live Ktemia API', () => {
  test('authentication test answers with the key status', async () => {
    const out = await appTester(App.authentication.test, { authData });
    expect(out).toBeTruthy();
  });

  test('search flights by name, then booking options', async () => {
    const out = await appTester(App.creates.search_flights.operation.perform, {
      authData,
      inputData: { origin: 'JFK', destination: 'Los Angeles', departureDate: inDays(21) },
    });
    expect(['results', 'search_ready', 'no_results']).toContain(out.status);
    if (out.status !== 'results') return;
    expect(out.top_price).toBeGreaterThan(0);
    const details = await appTester(App.creates.get_booking_options.operation.perform, {
      authData,
      inputData: { vertical: 'flights', token: out.searchToken, resultId: out.top_id },
    });
    expect(details.optionCount).toBeGreaterThan(0);
    expect(details.cheapestBookingUrl).toMatch(/^https:\/\//);
  });

  test('search rental cars at an airport code', async () => {
    const out = await appTester(App.creates.search_cars.operation.perform, {
      authData,
      inputData: { pickupLocation: 'AUS', pickupDate: inDays(21), dropoffDate: inDays(24) },
    });
    expect(['results', 'search_ready', 'no_results']).toContain(out.status);
  });
});
