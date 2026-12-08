'use strict';

const authentication = require('./authentication');
const searchFlights = require('./creates/search_flights');
const searchHotels = require('./creates/search_hotels');
const searchCars = require('./creates/search_cars');
const getResults = require('./creates/get_results');
const getBookingOptions = require('./creates/get_booking_options');

/** Sends the key on every request to the Ktemia API, and only there. */
const addApiKey = (request, z, bundle) => {
  if (String(request.url || '').startsWith('https://api.ktemia.com/')) {
    request.headers = request.headers || {};
    request.headers['X-API-Key'] = bundle.authData.apiKey;
    request.headers.Accept = 'application/json';
  }
  return request;
};

module.exports = {
  version: require('./package.json').version,
  platformVersion: require('zapier-platform-core').version,
  authentication,
  // Pass input through as the user typed or mapped it; the actions validate it themselves.
  flags: { cleanInputData: false },
  beforeRequest: [addApiKey],
  creates: {
    [searchFlights.key]: searchFlights,
    [searchHotels.key]: searchHotels,
    [searchCars.key]: searchCars,
    [getResults.key]: getResults,
    [getBookingOptions.key]: getBookingOptions,
  },
};
