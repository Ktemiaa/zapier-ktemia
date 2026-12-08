'use strict';

const { BASE_URL } = require('./lib/api');

module.exports = {
  type: 'custom',
  fields: [
    {
      key: 'apiKey',
      label: 'API Key',
      type: 'password',
      required: true,
      helpText: 'Create a key at [app.ktemia.com/api-keys](https://app.ktemia.com/api-keys). The Free plan includes 100 requests a month.',
    },
  ],
  // GET /key costs no quota.
  test: async (z) => {
    const response = await z.request({ url: `${BASE_URL}/key`, skipThrowForStatus: true });
    if (response.status === 401 || response.status === 403) {
      throw new z.errors.Error('Ktemia did not accept this API key. Check it at app.ktemia.com/api-keys.', 'INVALID_API_KEY', response.status);
    }
    if (response.status >= 400) throw new z.errors.Error(`Ktemia returned HTTP ${response.status}.`, 'REQUEST_FAILED', response.status);
    return response.data;
  },
  connectionLabel: (z, bundle) => {
    const data = bundle.inputData || {};
    const plan = data.plan || (data.data && data.data.plan);
    return plan ? `Ktemia (${plan} plan)` : 'Ktemia';
  },
};
