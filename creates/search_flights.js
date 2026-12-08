'use strict';

const { deadline } = require('../lib/api');
const { airportCode, bad, toDate, toInt } = require('../lib/input');
const search = require('../lib/search');
const samples = require('../lib/samples.json');

async function perform(z, bundle) {
  const until = deadline();
  const d = bundle.inputData;
  const body = {
    origin: await airportCode(z, d.origin, 'From', until),
    destination: await airportCode(z, d.destination, 'To', until),
    departureDate: toDate(z, d.departureDate, 'Departure date'),
  };
  if (body.origin === body.destination) throw bad(z, 'To', 'From and To must be different places.');
  if (d.returnDate) {
    body.returnDate = toDate(z, d.returnDate, 'Return date');
    if (body.returnDate < body.departureDate) throw bad(z, 'Return date', 'Return date cannot be before the departure date.');
  }
  const adults = toInt(z, d.adults, 'Adults', 1, 9);
  const children = toInt(z, d.children, 'Children', 0, 8);
  if (adults !== undefined || children !== undefined) {
    body.passengers = { adults: adults === undefined ? 1 : adults };
    if (children) body.passengers.children = children;
    if (body.passengers.adults + (children || 0) > 9) throw bad(z, 'Adults', 'There can be at most 9 travellers.');
  }
  if (d.cabin) body.cabin = d.cabin;
  const maxStops = toInt(z, d.maxStops, 'Maximum stops', 0, 2);
  if (maxStops !== undefined) body.maxStops = maxStops;
  const maxPrice = toInt(z, d.maxPrice, 'Maximum price', 1);
  if (maxPrice !== undefined) body.maxPrice = maxPrice;
  if (d.sortBy) body.sortBy = d.sortBy;
  return search.run(z, 'flights', body, until);
}

module.exports = {
  key: 'search_flights',
  noun: 'Flight Search',
  display: {
    label: 'Search Flights',
    description: 'Compares live fares from airlines and booking sites for a one-way or round-trip flight.',
  },
  operation: {
    perform,
    inputFields: [
      { key: 'origin', label: 'From', required: true, helpText: 'An airport or city code such as JFK or LON, or a name such as "New York". A name costs one extra API request to look up.' },
      { key: 'destination', label: 'To', required: true, helpText: 'An airport or city code such as LAX, or a name such as "Los Angeles".' },
      { key: 'departureDate', label: 'Departure Date', required: true, type: 'datetime', helpText: 'The day of the outbound flight, today or later.' },
      { key: 'returnDate', label: 'Return Date', type: 'datetime', helpText: 'Leave empty for a one-way flight. Round trips take the longest to search; see the note on Get Results.' },
      { key: 'adults', label: 'Adults', type: 'integer', helpText: 'Defaults to 1.' },
      { key: 'children', label: 'Children (2 to 11)', type: 'integer' },
      { key: 'cabin', label: 'Cabin', choices: { economy: 'Economy', premiumEconomy: 'Premium Economy', business: 'Business', first: 'First' } },
      { key: 'maxStops', label: 'Maximum Stops', type: 'integer', helpText: '0 for nonstop only, 1, or 2.' },
      { key: 'maxPrice', label: 'Maximum Price', type: 'integer', helpText: 'Whole currency units, for example 400.' },
      { key: 'sortBy', label: 'Sort By', choices: { bestValue: 'Best value', price: 'Price', duration: 'Duration', departure: 'Departure time', arrival: 'Arrival time' } },
    ],
    sample: samples.flights,
  },
};
