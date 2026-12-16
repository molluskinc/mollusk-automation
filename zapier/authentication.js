'use strict';

const { BASE_URL } = require('./lib/common');

const test = async (z) => {
  const response = await z.request({ url: `${BASE_URL}/v1/usage` });
  return response.data;
};

module.exports = {
  type: 'custom',
  fields: [
    {
      key: 'apiKey',
      label: 'API Key',
      type: 'password',
      required: true,
      helpText:
        'An API key from your Mollusk Geocoder dashboard (https://geocoder.mollusk.io). A test key (mgk_test_...) answers from sample data and is never counted.',
    },
  ],
  test,
  // bundle.inputData holds what the test returned (GET /v1/usage).
  connectionLabel: (z, bundle) => (bundle.inputData.plan ? `Plan ${bundle.inputData.plan}` : 'Mollusk Geocoder'),
};
