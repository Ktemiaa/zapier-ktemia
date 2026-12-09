'use strict';

const format = require('../lib/format');
const input = require('../lib/input');
const search = require('../lib/search');

const oneWay = require('./fixtures/one_way.json');
const hotels = require('./fixtures/hotels_london.json');
const cars = require('./fixtures/cars_austin.json');

class FakeError extends Error {
  constructor(message, code, status) {
    super(message);
    this.code = code;
    this.status = status;
  }
}
const z = { errors: { Error: FakeError, ThrottledError: FakeError } };

describe('format.page on real captures', () => {
  test('flights: JFK to LAX, 6 Jan 2027', () => {
    const out = format.page('flights', oneWay.results.response, 'tok');
    expect(out.totalResults).toBe(135);
    expect(out.top_airline).toBe('JetBlue');
    expect(out.top_flightNumbers).toBe('B6 523');
    expect(out.top_price).toBe(174);
    expect(out.top_cheapestSeller).toBe('Cheapflightsfares');
    expect(out.top_sellerCount).toBe(12);
    expect(out.lowestPrice).toBe(174);
    expect(out.nextToken).toBeTruthy();
    expect(out.results).toHaveLength(oneWay.results.response.flights.length);
  });

  test('hotels: first London hotel with its best total price', () => {
    const out = format.page('hotels', hotels.results.response, 'tok');
    const first = hotels.results.response.hotels[0];
    expect(out.top_name).toBe(first.name);
    expect(out.top_price).toBe(first.bestOption.totalPrice.amount);
    expect(out.top_cheapestSeller).toBe(first.bestOption.provider);
  });

  test('cars: seller name comes from the providers map', () => {
    const out = format.page('cars', cars.results.response, 'tok');
    expect(out.top_agency).toBe('Hertz');
    expect(out.top_cheapestSeller).toBe('Hertz');
    expect(out.top_price).toBe(150);
  });
});

describe('format.details', () => {
  test('flights: cheapest seller first, with a booking link', () => {
    const out = format.details('flights', oneWay.details.response);
    expect(out.cheapestPrice).toBe(174);
    expect(out.cheapestSeller).toBe('Cheapflightsfares');
    expect(out.cheapestBookingUrl).toMatch(/^https:\/\/api\.ktemia\.com\//);
    const prices = out.bookingOptions.map((o) => o.price);
    expect([...prices].sort((a, b) => a - b)).toEqual(prices);
  });

  test('cars: provider object becomes its name', () => {
    const out = format.details('cars', cars.details.response);
    expect(out.bookingOptions[0].seller).toBeTruthy();
    expect(typeof out.bookingOptions[0].seller).toBe('string');
  });
});

describe('input', () => {
  test('dates: accepts Zapier datetimes, rejects the past and fake dates', () => {
    const future = new Date(Date.now() + 10 * 86400000).toISOString();
    expect(input.toDate(z, future, 'Date')).toBe(future.slice(0, 10));
    expect(() => input.toDate(z, '2020-01-01', 'Date')).toThrow(/in the past/);
    expect(() => input.toDate(z, '2030-02-30', 'Date')).toThrow(/not a real calendar date/);
    expect(() => input.toDate(z, '', 'Date')).toThrow(/must be a date/);
  });

  test('airport codes skip the lookup', async () => {
    const zz = { ...z, request: jest.fn() };
    await expect(input.airportCode(zz, 'jfk', 'From', Date.now() + 20000)).resolves.toBe('JFK');
    expect(zz.request).not.toHaveBeenCalled();
  });

  test('a place name is looked up once', async () => {
    const zz = { ...z, request: jest.fn(async () => ({ status: 200, data: { airports: [{ code: 'LON' }] } })) };
    await expect(input.airportCode(zz, 'London', 'From', Date.now() + 20000)).resolves.toBe('LON');
    expect(zz.request).toHaveBeenCalledTimes(1);
    expect(zz.request.mock.calls[0][0].params).toEqual({ query: 'London' });
  });
});

describe('the 30-second Zapier budget', () => {
  test('a slow search returns its token instead of reading results', async () => {
    const zz = {
      ...z,
      request: jest.fn(async () => ({ status: 200, data: { searchToken: 'tok123' } })),
    };
    const until = Date.now() + 4000; // less than the time a results read needs
    const out = await search.run(zz, 'flights', {}, until);
    expect(out.status).toBe('search_ready');
    expect(out.searchToken).toBe('tok123');
    expect(zz.request).toHaveBeenCalledTimes(1);
  });

  test('every request gets only the time left', async () => {
    const zz = { ...z, request: jest.fn(async () => ({ status: 200, data: { searchToken: 't' } })) };
    await search.run(zz, 'flights', {}, Date.now() + 5000);
    expect(zz.request.mock.calls[0][0].timeout).toBeLessThanOrEqual(5000);
  });

  test('NO_RESULTS is an empty answer, not a failure', async () => {
    const zz = {
      ...z,
      request: jest.fn(async () => ({ status: 404, data: { success: false, error: { code: 'NO_RESULTS', message: 'none' } } })),
    };
    const out = await search.run(zz, 'flights', {}, Date.now() + 20000);
    expect(out.status).toBe('no_results');
  });

  test('QUOTA_EXCEEDED explains what to do', async () => {
    const zz = {
      ...z,
      request: jest.fn(async () => ({ status: 429, data: { error: { code: 'QUOTA_EXCEEDED', message: 'Monthly quota used.' } }, getHeader: () => null })),
    };
    await expect(search.run(zz, 'flights', {}, Date.now() + 20000)).rejects.toThrow(/upgrade at/);
  });
});

describe('1.0.1 fixes', () => {
  const auth = require('../authentication');
  test('connection label uses plan and key fingerprint, not the app name', () => {
    const label = auth.connectionLabel({}, { inputData: { success: true, data: { plan: { name: 'pro' }, key: { fingerprint: '1a2b3c4d' } } } });
    expect(label).toBe('Pro plan, key 1a2b3c4d');
    expect(label).not.toMatch(/Ktemia|object/);
  });
  test('a hotel with only a before-tax rate still gets a price', () => {
    const body = { hotels: [{ id: '1', name: 'H', bestOption: { provider: 'Trip.com', price: { amount: 237, currency: 'USD', formatted: '$237' } } }] };
    const out = format.page('hotels', body, 't');
    expect(out.top_price).toBe(237);
    expect(out.top_priceIncludesTax).toBe(false);
  });
});
