'use strict';

const { deadline } = require('../lib/api');
const { bad } = require('../lib/input');
const search = require('../lib/search');
const samples = require('../lib/samples.json');

const VERTICALS = { flights: 'Flights', hotels: 'Hotels', cars: 'Rental cars' };

async function perform(z, bundle) {
  const d = bundle.inputData;
  if (!VERTICALS[d.vertical]) throw bad(z, 'Search type', 'Choose Flights, Hotels, or Rental cars.');
  const token = String(d.token || '').trim();
  if (!token) throw bad(z, 'Token', 'Map the Search Token or Next Page Token from an earlier Ktemia step.');
  return search.results(z, d.vertical, token, deadline());
}

module.exports = {
  key: 'get_results',
  noun: 'Results Page',
  display: {
    label: 'Get Results',
    description: 'Reads a page of results for a search: the next page, or page 1 of a search that ran out of time.',
  },
  operation: {
    perform,
    inputFields: [
      { key: 'vertical', label: 'Search Type', required: true, choices: VERTICALS },
      {
        key: 'token',
        label: 'Token',
        required: true,
        helpText:
          'The **Search Token** from a Search step (for page 1), or its **Next Page Token** (for the next page). Tokens last 60 minutes. Each page counts as one API request.',
      },
    ],
    sample: samples.flights,
  },
};
