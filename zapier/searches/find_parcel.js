'use strict';

const { BASE_URL, clean, flatten } = require('../lib/common');
const { raiseForApiError } = require('../middleware');

const perform = async (z, bundle) => {
  const parcelId = clean(bundle.inputData.parcel_id);
  if (!parcelId) throw new z.errors.Error('Parcel ID is required.', 'bad_input', 400);
  const response = await z.request({
    url: `${BASE_URL}/v1/parcels/${encodeURIComponent(parcelId)}`,
    skipThrowForStatus: true,
  });
  // 404: no such parcel in this data version. That is "not found" for a search.
  if (response.status === 404) return [];
  raiseForApiError(response, z);
  const parcel = flatten(response.data, 'parcel');
  const buildings = Array.isArray(parcel.buildings) ? parcel.buildings : [];
  return [
    {
      id: parcel.parcel_id,
      ...parcel,
      building_count: buildings.length,
      geometry_json: parcel.geometry ? JSON.stringify(parcel.geometry) : undefined,
    },
  ];
};

module.exports = {
  key: 'find_parcel',
  noun: 'Parcel',
  display: {
    label: 'Find Parcel',
    description:
      'Gets the boundary and the buildings of a parcel by the Parcel ID of a geocode answer. Each found parcel is one record of your plan.',
  },
  operation: {
    inputFields: [
      {
        key: 'parcel_id',
        label: 'Parcel ID',
        required: true,
        helpText: 'The Parcel ID of a Geocode Address or Reverse Geocode answer.',
      },
    ],
    perform,
    sample: {
      id: '99001.12-0034',
      parcel_id: '99001.12-0034',
      mollusk_parcel_id: 'mp_01jb2x',
      county_fips: '99001',
      tolerance_m: 1,
      geometry: {
        type: 'Polygon',
        coordinates: [[[-139.9991, 30.0001], [-139.9988, 30.0001], [-139.9988, 30.0003], [-139.9991, 30.0003], [-139.9991, 30.0001]]],
      },
      buildings: [{ rooftop: true, area_m2: 180.5, height_m: 6.2, confidence: 0.93 }],
      building_count: 1,
      geometry_json: '{"type":"Polygon","coordinates":[[[-139.9991,30.0001],[-139.9988,30.0001],[-139.9988,30.0003],[-139.9991,30.0003],[-139.9991,30.0001]]]}',
      request_id: '0123456789abcdef0123456a',
      data_version: '2026m12d',
      code_version: '0.1.0',
      attribution: ['Public parcel, building footprint and address data'],
      attribution_text: 'Public parcel, building footprint and address data',
    },
    outputFields: [
      { key: 'parcel_id', label: 'Parcel ID' },
      { key: 'mollusk_parcel_id', label: 'Mollusk Parcel ID' },
      { key: 'county_fips', label: 'County FIPS' },
      { key: 'building_count', label: 'Building Count', type: 'integer' },
      { key: 'geometry_json', label: 'Boundary (GeoJSON)' },
      { key: 'data_version', label: 'Data Version' },
      { key: 'attribution_text', label: 'Attribution' },
    ],
  },
};
