'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { validate } = require('../scripts/validate');

let result;
test.before(async () => {
  result = await validate();
});

test('app passes the Make editor schemas and the cross-file checks', () => {
  assert.deepEqual(result.problems, []);
});

const code = (id, type) => result.loaded[result.manifest.components.module[id].codeFiles[type]];

test('base sends the key as a Bearer header and hides it from logs', () => {
  const base = result.loaded[result.manifest.generalCodeFiles.base];
  assert.equal(base.baseUrl, 'https://geocoder.mollusk.io');
  assert.equal(base.headers.Authorization, 'Bearer {{connection.apiKey}}');
  assert.deepEqual(base.log.sanitize, ['request.headers.authorization']);
  assert.equal(base.response.error['429'].type, 'RateLimitError');
});

test('connection is tested with GET /v1/usage', () => {
  const conn = result.manifest.components.connection.molluskApiKey;
  const api = result.loaded[conn.codeFiles.communication];
  assert.equal(api.url, 'https://geocoder.mollusk.io/v1/usage');
  assert.equal(api.method, 'GET');
  assert.equal(api.headers.Authorization, 'Bearer {{parameters.apiKey}}');
  const params = result.loaded[conn.codeFiles.params];
  assert.equal(params[0].type, 'password');
});

test('geocode sends every input field it offers, and only the API fields', () => {
  const api = code('geocodeAddress', 'communication');
  assert.equal(api.method, 'POST');
  assert.equal(api.url, '/v1/geocode');
  const apiFields = ['address', 'street', 'unit', 'city', 'county', 'state', 'zip', 'candidate_id'];
  assert.deepEqual(Object.keys(api.body).sort(), [...apiFields].sort());
  const offered = new Set();
  for (const option of code('geocodeAddress', 'mappableParams')[0].options) {
    for (const p of option.nested) offered.add(p.name);
  }
  assert.deepEqual([...offered].sort(), [...apiFields].sort());
  for (const field of ['unit', 'city', 'county', 'state', 'zip']) {
    assert.match(api.body[field], /ifempty\(parameters\.\w+, undefined\)/, `${field} is left out when empty`);
  }
});

test('reverse and parcel call the right paths', () => {
  const reverse = code('reverseGeocode', 'communication');
  assert.equal(reverse.url, '/v1/reverse');
  assert.deepEqual(Object.keys(reverse.body), ['lat', 'lon', 'inside_parcel']);
  const parcel = code('getParcel', 'communication');
  assert.equal(parcel.method, 'GET');
  assert.equal(parcel.url, '/v1/parcels/{{encodeURL(parameters.parcel_id)}}');
});

test('the universal module only reaches paths under the base URL', () => {
  const api = code('makeApiCall', 'communication');
  // Always a path joined to the base URL; leading slashes the user typed are dropped,
  // so no host (or protocol-relative "//host") can come from the user.
  assert.equal(api.url, "/{{replace(parameters.url, '/^\\/+/', '')}}");
});

test('geocode and reverse give h3 as their last output field, mapped from the answer', () => {
  for (const id of ['geocodeAddress', 'reverseGeocode']) {
    const output = code(id, 'communication').response.output;
    const keys = Object.keys(output);
    assert.equal(keys[keys.length - 1], 'h3', `${id}: h3 is appended, not inserted`);
    assert.equal(output.h3, '{{body.result.h3}}');
    const iface = code(id, 'interface');
    assert.deepEqual(iface[iface.length - 1], { name: 'h3', type: 'text', label: 'H3 cell' });
    assert.match(code(id, 'samples').h3, /^[0-9a-f]{15}$/);
  }
});
