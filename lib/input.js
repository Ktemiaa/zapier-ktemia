'use strict';

/**
 * Turns what a Zap user typed (or mapped from another app) into what the
 * Ktemia API accepts. Places can be names: "London", "Austin airport",
 * "Heathrow". Those are looked up first, which costs one API request; typing
 * a code (JFK, LON) or an id skips the lookup.
 */

const { call } = require('./api');

function bad(z, field, message) {
  return new z.errors.Error(`${message} Nothing was sent to Ktemia, so no quota was used.`, 'INVALID_INPUT', 400);
}

/** YYYY-MM-DD from "2027-01-06", "2027-01-06T09:00:00Z", or anything Zapier dates look like. */
function toDate(z, value, field) {
  const text = String(value == null ? '' : value).trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(text);
  let iso;
  if (match) {
    iso = `${match[1]}-${match[2]}-${match[3]}`;
  } else if (text) {
    const parsed = new Date(text);
    if (!Number.isNaN(parsed.getTime())) iso = parsed.toISOString().slice(0, 10);
  }
  if (!iso) throw bad(z, field, `${field} must be a date such as 2027-01-06.`);
  const [y, m, d] = iso.split('-').map(Number);
  const check = new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10);
  if (check !== iso) throw bad(z, field, `${field} is not a real calendar date: ${iso}.`);
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  if (iso < yesterday) throw bad(z, field, `${field} is in the past: ${iso}.`);
  return iso;
}

function toInt(z, value, field, min, max) {
  if (value === undefined || value === null || value === '') return undefined;
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || (max !== undefined && n > max)) {
    throw bad(z, field, `${field} must be a whole number from ${min}${max !== undefined ? ` to ${max}` : ''}.`);
  }
  return n;
}

const isCode = (value) => /^[A-Za-z]{3,4}$/.test(value);

/** IATA airport or city code. A name is looked up with GET /flights/airports. */
async function airportCode(z, value, field, until) {
  const text = String(value || '').trim();
  if (!text) throw bad(z, field, `${field} is required, for example JFK or "New York".`);
  if (isCode(text)) return text.toUpperCase();
  const body = await call(z, { path: '/flights/airports', params: { query: text.slice(0, 80) }, until });
  const first = (body.airports || [])[0];
  if (!first) throw bad(z, field, `No airport or city matches "${text}". Try a code such as JFK.`);
  return first.code;
}

/** Hotel location id. A name is looked up with GET /hotels/locations. */
async function hotelLocation(z, value, until) {
  const text = String(value || '').trim();
  if (!text) throw bad(z, 'Location', 'Location is required, for example "London" or a hotel name.');
  if (/^\d+$/.test(text)) return text;
  const body = await call(z, { path: '/hotels/locations', params: { query: text.slice(0, 80) }, until });
  const first = (body.locations || [])[0];
  if (!first) throw bad(z, 'Location', `No hotel location matches "${text}".`);
  return first.locationId;
}

/** Car rental location id or airport code. A name is looked up with GET /cars/locations. */
async function carLocation(z, value, field, until) {
  const text = String(value || '').trim();
  if (!text) throw bad(z, field, `${field} is required, for example "Austin airport" or AUS.`);
  if (/^\d+$/.test(text) || isCode(text)) return text.toUpperCase();
  const body = await call(z, { path: '/cars/locations', params: { query: text.slice(0, 80) }, until });
  const first = (body.locations || [])[0];
  if (!first) throw bad(z, field, `No car rental location matches "${text}".`);
  return first.locationId;
}

module.exports = { airportCode, bad, carLocation, hotelLocation, toDate, toInt };
