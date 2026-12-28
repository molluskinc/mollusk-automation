'use strict';

const { BASE_URL, buildGeocodeBody, flatten } = require('../lib/common');
const { geocodeInputFields, answerOutputFields, h3OutputField, sampleAnswer } = require('../lib/fields');

// As Geocode Address, but a search: an answer without a point (NO_MATCH,
// AMBIGUOUS, UNSUPPORTED, BAD_ADDRESS) is "not found", so a Zap can branch on it.
// Every answer still counts as one record.
const FOUND = new Set(['OK', 'APPROXIMATE']);

const perform = async (z, bundle) => {
  const response = await z.request({
    method: 'POST',
    url: `${BASE_URL}/v1/geocode`,
    body: buildGeocodeBody(bundle.inputData, z),
  });
  const item = flatten(response.data, 'result');
  return FOUND.has(item.code) ? [item] : [];
};

module.exports = {
  key: 'find_address',
  noun: 'Address',
  display: {
    label: 'Find Address Location',
    description:
      'Finds the location of a US address and returns nothing when it has no point (no match or ambiguous). Each search is one record of your plan.',
  },
  operation: {
    inputFields: geocodeInputFields,
    perform,
    sample: sampleAnswer,
    outputFields: [...answerOutputFields, h3OutputField],
  },
};
