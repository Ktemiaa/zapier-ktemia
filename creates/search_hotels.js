'use strict';

const { deadline } = require('../lib/api');
const { bad, hotelLocation, toDate, toInt } = require('../lib/input');
const search = require('../lib/search');
const samples = require('../lib/samples.json');

async function perform(z, bundle) {
  const until = deadline();
  const d = bundle.inputData;
  const body = {
    location: await hotelLocation(z, d.location, until),
    checkin: toDate(z, d.checkin, 'Check-in'),
    checkout: toDate(z, d.checkout, 'Check-out'),
  };
  const nights = (Date.parse(body.checkout) - Date.parse(body.checkin)) / 86400000;
  if (nights < 1 || nights > 30) throw bad(z, 'Check-out', `Check-out must be 1 to 30 nights after check-in (got ${nights}).`);
  const adults = toInt(z, d.adults, 'Adults', 1, 16);
  if (adults !== undefined) body.adults = adults;
  const rooms = toInt(z, d.rooms, 'Rooms', 1, 8);
  if (rooms !== undefined) body.rooms = rooms;
  const minStars = toInt(z, d.minStars, 'Minimum stars', 2, 5);
  if (minStars !== undefined) body.minStars = minStars;
  const maxPrice = toInt(z, d.maxPrice, 'Maximum price', 1);
  if (maxPrice !== undefined) body.maxPrice = maxPrice;
  if (d.freeCancellation === true || d.freeCancellation === 'true') body.freeCancellation = true;
  if (d.sortBy) body.sortBy = d.sortBy;
  return search.run(z, 'hotels', body, until);
}

module.exports = {
  key: 'search_hotels',
  noun: 'Hotel Search',
  display: {
    label: 'Search Hotels',
    description: 'Compares live hotel prices from booking sites for a place and dates.',
  },
  operation: {
    perform,
    inputFields: [
      { key: 'location', label: 'Location', required: true, helpText: 'A city, area, or hotel name such as "London", or a Ktemia hotel location ID. A name costs one extra API request to look up.' },
      { key: 'checkin', label: 'Check-in Date', required: true, type: 'datetime' },
      { key: 'checkout', label: 'Check-out Date', required: true, type: 'datetime', helpText: '1 to 30 nights after check-in.' },
      { key: 'adults', label: 'Adults', type: 'integer', helpText: 'Defaults to 2.' },
      { key: 'rooms', label: 'Rooms', type: 'integer' },
      { key: 'minStars', label: 'Minimum Stars', type: 'integer', helpText: '2 to 5.' },
      { key: 'maxPrice', label: 'Maximum Price', type: 'integer' },
      { key: 'freeCancellation', label: 'Free Cancellation Only', type: 'boolean' },
      { key: 'sortBy', label: 'Sort By', choices: { bestValue: 'Best value', price: 'Price', rating: 'Guest rating', stars: 'Stars', distance: 'Distance' } },
    ],
    sample: samples.hotels,
  },
};
