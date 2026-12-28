'use strict';

const { BASE_URL, buildReverseBody, flatten } = require('../lib/common');
const { answerOutputFields, h3OutputField, sampleAnswer } = require('../lib/fields');

const perform = async (z, bundle) => {
  const response = await z.request({
    method: 'POST',
    url: `${BASE_URL}/v1/reverse`,
    body: buildReverseBody(bundle.inputData, z),
  });
  return flatten(response.data, 'result');
};

module.exports = {
  key: 'reverse_geocode',
  noun: 'Coordinate',
  display: {
    label: 'Reverse Geocode',
    description:
      'Finds the nearest US address to a latitude and longitude. Each call is one record of your plan.',
  },
  operation: {
    inputFields: [
      { key: 'lat', label: 'Latitude', type: 'number', required: true },
      { key: 'lon', label: 'Longitude', type: 'number', required: true },
      {
        key: 'inside_parcel',
        label: 'Inside Parcel',
        type: 'boolean',
        default: 'false',
        helpText: 'Answer with an address of the parcel at the point, and that parcel, when there is one.',
      },
    ],
    perform,
    sample: { ...sampleAnswer, accuracy: 'nearest_address', distance_m: 0 },
    outputFields: [...answerOutputFields, { key: 'distance_m', label: 'Distance (m)', type: 'number' }, h3OutputField],
  },
};
