'use strict';

const { call, deadline } = require('../lib/api');
const { bad } = require('../lib/input');
const format = require('../lib/format');
const samples = require('../lib/samples.json');

const VERTICALS = { flights: 'Flights', hotels: 'Hotels', cars: 'Rental cars' };

async function perform(z, bundle) {
  const d = bundle.inputData;
  if (!VERTICALS[d.vertical]) throw bad(z, 'Search type', 'Choose Flights, Hotels, or Rental cars.');
  const token = String(d.token || '').trim();
  const resultId = String(d.resultId || '').trim();
  if (!token) throw bad(z, 'Search Token', 'Map the Search Token from the Search or Get Results step.');
  if (!resultId) throw bad(z, 'Result ID', 'Map a result ID, such as Top ID, from the Search or Get Results step.');
  const body = await call(z, { path: `/${d.vertical}/details`, params: { token, resultId }, until: deadline() });
  return format.details(d.vertical, body);
}

module.exports = {
  key: 'get_booking_options',
  noun: 'Booking Options',
  display: {
    label: 'Get Booking Options',
    description: "Lists every seller's price and booking link for one flight, hotel, or rental car from a search.",
  },
  operation: {
    perform,
    inputFields: [
      { key: 'vertical', label: 'Search Type', required: true, choices: VERTICALS },
      { key: 'token', label: 'Search Token', required: true, helpText: 'The Search Token from the step that found the result.' },
      { key: 'resultId', label: 'Result ID', required: true, helpText: 'For example **Top ID**, or an ID from the results list.' },
    ],
    sample: samples.flightDetails,
  },
};
