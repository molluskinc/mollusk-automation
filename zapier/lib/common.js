'use strict';

const BASE_URL = 'https://geocoder.mollusk.io';

const PART_FIELDS = ['unit', 'city', 'county', 'state', 'zip'];

const clean = (value) => {
  if (value === undefined || value === null) return undefined;
  const text = String(value).trim();
  return text === '' ? undefined : text;
};

// The JSON body of POST /v1/geocode. The API refuses unknown fields, so only
// fields with a value go in. A one-line address wins over a street.
const buildGeocodeBody = (inputData, z) => {
  const body = {};
  const candidateId = clean(inputData.candidate_id);
  const address = clean(inputData.address);
  const street = clean(inputData.street);
  if (candidateId && !address && !street) {
    body.candidate_id = candidateId;
    return body;
  }
  if (address) body.address = address;
  else if (street) body.street = street;
  for (const field of PART_FIELDS) {
    const value = clean(inputData[field]);
    if (value !== undefined) body[field] = value;
  }
  if (!body.address && !body.street && !body.zip && !body.city) {
    throw new z.errors.Error(
      'Give an address, a street, or a ZIP or city alone.',
      'bad_input',
      400
    );
  }
  return body;
};

const toNumber = (value, name, min, max, z) => {
  const n = typeof value === 'number' ? value : Number(clean(value));
  if (!Number.isFinite(n) || n < min || n > max) {
    throw new z.errors.Error(`${name} must be a number from ${min} to ${max}.`, 'bad_input', 400);
  }
  return n;
};

const toBool = (value) => value === true || value === 'true' || value === 'yes';

const buildReverseBody = (inputData, z) => {
  const body = {
    lat: toNumber(inputData.lat, 'Latitude', -90, 90, z),
    lon: toNumber(inputData.lon, 'Longitude', -180, 180, z),
  };
  if (toBool(inputData.inside_parcel)) body.inside_parcel = true;
  return body;
};

// One flat object: the answer's fields beside the versions and attribution.
// Zapier shows nested arrays poorly, so attribution is also given as one line.
const flatten = (body, key) => {
  const inner = (body && body[key]) || {};
  return {
    ...inner,
    request_id: body.request_id,
    data_version: body.data_version,
    code_version: body.code_version,
    attribution: body.attribution,
    attribution_text: Array.isArray(body.attribution) ? body.attribution.join('; ') : undefined,
  };
};

module.exports = { BASE_URL, buildGeocodeBody, buildReverseBody, flatten, clean };
