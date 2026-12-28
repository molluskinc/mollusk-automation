'use strict';

const { BASE_URL, buildGeocodeBody, flatten } = require('../lib/common');
const { geocodeInputFields, answerOutputFields, h3OutputField, sampleAnswer } = require('../lib/fields');

const perform = async (z, bundle) => {
  const response = await z.request({
    method: 'POST',
    url: `${BASE_URL}/v1/geocode`,
    body: buildGeocodeBody(bundle.inputData, z),
  });
  return flatten(response.data, 'result');
};

module.exports = {
  key: 'geocode_address',
  noun: 'Address',
  display: {
    label: 'Geocode Address',
    description:
      'Finds the latitude and longitude of a US address, with its parcel when known. Each call is one record of your plan.',
  },
  operation: {
    inputFields: geocodeInputFields,
    perform,
    sample: sampleAnswer,
    outputFields: [...answerOutputFields, h3OutputField],
  },
};
