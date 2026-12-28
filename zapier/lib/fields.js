'use strict';

const geocodeInputFields = [
  {
    key: 'address',
    label: 'Address',
    helpText:
      'The whole address in one line, such as "10 Main St, Springfield, ZZ 00001". Leave empty to use Street and the other parts instead. A ZIP or a city and state alone answers at its centre.',
  },
  { key: 'street', label: 'Street', helpText: 'House number and street. Used when Address is empty.' },
  { key: 'unit', label: 'Unit', helpText: 'Returned as given, never matched. At most 40 bytes.' },
  { key: 'city', label: 'City' },
  { key: 'county', label: 'County', helpText: 'The county name (with state) or its 5-digit FIPS code.' },
  { key: 'state', label: 'State', helpText: 'The two-letter code or the name.' },
  { key: 'zip', label: 'ZIP' },
  {
    key: 'candidate_id',
    label: 'Candidate ID',
    helpText: 'From the candidates of an AMBIGUOUS answer. Used alone, when Address and Street are empty.',
  },
];

const answerOutputFields = [
  { key: 'code', label: 'Code' },
  { key: 'accuracy', label: 'Accuracy' },
  { key: 'lat', label: 'Latitude', type: 'number' },
  { key: 'lon', label: 'Longitude', type: 'number' },
  { key: 'confidence', label: 'Confidence', type: 'number' },
  { key: 'county_fips', label: 'County FIPS' },
  { key: 'parcel_id', label: 'Parcel ID' },
  { key: 'mollusk_parcel_id', label: 'Mollusk Parcel ID' },
  { key: 'address__formatted', label: 'Formatted Address' },
  { key: 'address__house_number', label: 'House Number' },
  { key: 'address__street', label: 'Street' },
  { key: 'address__unit', label: 'Unit' },
  { key: 'address__city', label: 'City' },
  { key: 'address__state', label: 'State' },
  { key: 'address__zip', label: 'ZIP' },
  { key: 'request_id', label: 'Request ID' },
  { key: 'data_version', label: 'Data Version' },
  { key: 'attribution_text', label: 'Attribution' },
];

// New output fields go after the existing ones, last in each step.
// h3: the H3 cell (resolution 15) of the point, 15 lower-case hex digits; absent without a point.
const h3OutputField = { key: 'h3', label: 'H3 Cell' };

const sampleAnswer = {
  code: 'OK',
  accuracy: 'rooftop',
  lat: 30.000203,
  lon: -139.998951,
  confidence: 0.85,
  county_fips: '99001',
  parcel_id: '99001.12-0034',
  mollusk_parcel_id: 'mp_01jb2x',
  h3: '8f364267116ab74',
  address: {
    house_number: '10',
    street: 'Main St',
    city: 'Springfield',
    state: 'ZZ',
    zip: '00001',
    formatted: '10 Main St, Springfield, ZZ 00001',
  },
  corrections: [],
  request_id: '0123456789abcdef01234568',
  data_version: '2026m12d',
  code_version: '0.1.0',
  attribution: ['Public parcel, building footprint and address data'],
  attribution_text: 'Public parcel, building footprint and address data',
};

module.exports = { geocodeInputFields, answerOutputFields, h3OutputField, sampleAnswer };
