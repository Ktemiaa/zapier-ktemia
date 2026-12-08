'use strict';

const { deadline } = require('../lib/api');
const { bad, carLocation, toDate, toInt } = require('../lib/input');
const search = require('../lib/search');
const samples = require('../lib/samples.json');

async function perform(z, bundle) {
  const until = deadline();
  const d = bundle.inputData;
  const body = {
    pickupLocation: await carLocation(z, d.pickupLocation, 'Pick-up location', until),
    pickupDate: toDate(z, d.pickupDate, 'Pick-up date'),
    dropoffDate: toDate(z, d.dropoffDate, 'Drop-off date'),
  };
  if (body.dropoffDate < body.pickupDate) throw bad(z, 'Drop-off date', 'Drop-off date cannot be before pick-up date.');
  if (d.dropoffLocation) body.dropoffLocation = await carLocation(z, d.dropoffLocation, 'Drop-off location', until);
  const driverAge = toInt(z, d.driverAge, 'Driver age', 18, 99);
  if (driverAge !== undefined) body.driverAge = driverAge;
  if (d.transmission) body.transmission = d.transmission;
  const maxPrice = toInt(z, d.maxPrice, 'Maximum price', 1);
  if (maxPrice !== undefined) body.maxPrice = maxPrice;
  if (d.sortBy) body.sortBy = d.sortBy;
  return search.run(z, 'cars', body, until);
}

module.exports = {
  key: 'search_cars',
  noun: 'Car Rental Search',
  display: {
    label: 'Search Rental Cars',
    description: 'Compares live rental car prices from agencies and booking sites at a city or airport.',
  },
  operation: {
    perform,
    inputFields: [
      { key: 'pickupLocation', label: 'Pick-up Location', required: true, helpText: 'A city or airport such as "Austin airport", an airport code such as AUS, or a Ktemia car location ID.' },
      { key: 'pickupDate', label: 'Pick-up Date', required: true, type: 'datetime' },
      { key: 'dropoffDate', label: 'Drop-off Date', required: true, type: 'datetime' },
      { key: 'dropoffLocation', label: 'Drop-off Location', helpText: 'Only for a one-way rental. Leave empty to return the car where you picked it up.' },
      { key: 'driverAge', label: 'Driver Age', type: 'integer', helpText: 'Drivers under 25 often pay more.' },
      { key: 'transmission', label: 'Transmission', choices: { automatic: 'Automatic', manual: 'Manual' } },
      { key: 'maxPrice', label: 'Maximum Price', type: 'integer' },
      { key: 'sortBy', label: 'Sort By', choices: { bestValue: 'Best value', price: 'Price', distance: 'Distance from city centre', rating: 'Rating' } },
    ],
    sample: samples.cars,
  },
};
