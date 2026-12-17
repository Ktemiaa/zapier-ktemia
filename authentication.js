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
      helpText:
        'To find your API key, log in to Ktemia and go to your [API Keys page](https://app.ktemia.com/api-keys), where you can create a new key. The Free plan includes 100 requests a month.',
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
  // "Pro plan, key 1a2b3c4d": the plan and the key's short fingerprint (not usable as a credential).
  connectionLabel: (z, bundle) => {
    const raw = bundle.inputData || {};
    const data = raw.data && typeof raw.data === 'object' ? raw.data : raw;
    const plan = data.plan && typeof data.plan === 'object' ? data.plan.name : data.plan;
    const fingerprint = data.key && data.key.fingerprint;
    const parts = [];
    if (plan) parts.push(`${String(plan).charAt(0).toUpperCase()}${String(plan).slice(1)} plan`);
    if (fingerprint) parts.push(`key ${fingerprint}`);
    return parts.join(', ');
  },
};
