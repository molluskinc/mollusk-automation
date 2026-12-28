'use strict';

const nock = require('nock');
const zapier = require('zapier-platform-core');
// The same check `zapier validate` runs on the compiled app (functions stood in for).
const schemaTools = require('zapier-platform-core/src/tools/schema');
const App = require('../index');

const appTester = zapier.createAppTester(App);
zapier.tools.env.inject();

const API = 'https://geocoder.mollusk.io';
const KEY = 'mgk_test_not_a_real_key';
const authData = { apiKey: KEY };

const answer = (result) => ({
  request_id: '0123456789abcdef01234568',
  result,
  data_version: '2026m12d',
  code_version: '0.1.0',
  attribution: ['Public parcel, building footprint and address data', 'Example notice'],
});

const ok = {
  code: 'OK',
  accuracy: 'rooftop',
  lat: 30.000203,
  lon: -139.998951,
  confidence: 0.85,
  county_fips: '99001',
  parcel_id: '99001.12-0034',
  h3: '8f364267116ab74',
  address: { house_number: '10', street: 'Main St', city: 'Springfield', state: 'ZZ', zip: '00001', formatted: '10 Main St, Springfield, ZZ 00001' },
  corrections: [],
};

beforeAll(() => nock.disableNetConnect());
afterEach(() => {
  expect(nock.isDone()).toBe(true);
  nock.cleanAll();
});
afterAll(() => nock.enableNetConnect());

describe('app definition', () => {
  it('passes the Zapier schema', () => {
    expect(schemaTools.validateApp(schemaTools.prepareApp(App))).toEqual([]);
  });

  it('has h3 as the last output field and in the sample of every answer step', () => {
    const steps = [App.creates.geocode_address, App.creates.reverse_geocode, App.searches.find_address];
    for (const step of steps) {
      const keys = step.operation.outputFields.map((f) => f.key);
      expect(keys[keys.length - 1]).toBe('h3');
      expect(keys.filter((k) => k === 'h3')).toHaveLength(1);
      expect(step.operation.sample.h3).toMatch(/^[0-9a-f]{15}$/);
    }
    // fields that were there keep their places
    const reverseKeys = App.creates.reverse_geocode.operation.outputFields.map((f) => f.key);
    expect(reverseKeys.slice(-2)).toEqual(['distance_m', 'h3']);
  });
});

describe('authentication', () => {
  it('tests the key with GET /v1/usage as a Bearer header', async () => {
    nock(API, { reqheaders: { authorization: `Bearer ${KEY}` } })
      .get('/v1/usage')
      .reply(200, { plan: 'free', records_used: 3, records_limit: 1000, records_remaining: 997, resets: '2027-01-01T00:00:00Z' });
    const result = await appTester(App.authentication.test, { authData });
    expect(result.plan).toBe('free');
    const label = App.authentication.connectionLabel({}, { inputData: result });
    expect(label).toBe('Plan free');
  });

  it('turns a 401 into an auth error with the API message', async () => {
    nock(API)
      .get('/v1/usage')
      .reply(401, { error: { code: 'invalid_key', message: 'This key is not valid.', request_id: 'r401' } });
    await expect(appTester(App.authentication.test, { authData: { apiKey: 'bad' } })).rejects.toThrow(
      /This key is not valid\. \(request r401\)/
    );
  });
});

describe('Geocode Address', () => {
  it('sends only the filled fields and flattens the answer', async () => {
    nock(API, { reqheaders: { authorization: `Bearer ${KEY}` } })
      .post('/v1/geocode', { address: '10 Main St, Springfield, ZZ 00001', unit: 'Apt 4' })
      .reply(200, answer(ok));
    const result = await appTester(App.creates.geocode_address.operation.perform, {
      authData,
      inputData: { address: ' 10 Main St, Springfield, ZZ 00001 ', street: '', unit: 'Apt 4', city: '' },
    });
    expect(result.code).toBe('OK');
    expect(result.lat).toBe(30.000203);
    expect(result.h3).toBe('8f364267116ab74');
    expect(result.address.formatted).toBe('10 Main St, Springfield, ZZ 00001');
    expect(result.data_version).toBe('2026m12d');
    expect(result.attribution_text).toBe('Public parcel, building footprint and address data; Example notice');
  });

  it('sends street with its parts when Address is empty', async () => {
    nock(API)
      .post('/v1/geocode', { street: '10 Main St', county: '99001', state: 'ZZ' })
      .reply(200, answer(ok));
    await appTester(App.creates.geocode_address.operation.perform, {
      authData,
      inputData: { street: '10 Main St', county: '99001', state: 'ZZ' },
    });
  });

  it('sends a candidate_id alone', async () => {
    nock(API).post('/v1/geocode', { candidate_id: 'c1.ZZ.99001.main_20st.10.00001' }).reply(200, answer(ok));
    await appTester(App.creates.geocode_address.operation.perform, {
      authData,
      inputData: { candidate_id: 'c1.ZZ.99001.main_20st.10.00001', state: 'ZZ' },
    });
  });

  it('refuses an empty input without a call', async () => {
    await expect(
      appTester(App.creates.geocode_address.operation.perform, { authData, inputData: { unit: '4' } })
    ).rejects.toThrow(/Give an address/);
  });

  it('raises a throttle error with Retry-After on 429', async () => {
    nock(API)
      .post('/v1/geocode')
      .reply(429, { error: { code: 'rate_limited', message: 'Over the rate.', request_id: 'r429' } }, { 'Retry-After': '2' });
    await expect(
      appTester(App.creates.geocode_address.operation.perform, { authData, inputData: { zip: '78701' } })
    ).rejects.toMatchObject({ name: 'ThrottledError' });
  });

  it('raises the API error code on 402', async () => {
    nock(API)
      .post('/v1/geocode')
      .reply(402, { error: { code: 'quota_exceeded', message: 'The monthly records are used.', request_id: 'r402' } });
    await expect(
      appTester(App.creates.geocode_address.operation.perform, { authData, inputData: { zip: '78701' } })
    ).rejects.toThrow(/The monthly records are used/);
  });
});

describe('Reverse Geocode', () => {
  it('sends numbers and inside_parcel only when on', async () => {
    nock(API)
      .post('/v1/reverse', { lat: 30.00018, lon: -139.99896, inside_parcel: true })
      .reply(200, answer({ ...ok, accuracy: 'inside_parcel', distance_m: 0 }));
    const result = await appTester(App.creates.reverse_geocode.operation.perform, {
      authData,
      inputData: { lat: '30.00018', lon: '-139.99896', inside_parcel: 'true' },
    });
    expect(result.accuracy).toBe('inside_parcel');
    expect(result.h3).toBe('8f364267116ab74');

    nock(API).post('/v1/reverse', { lat: 30.5, lon: -97.1 }).reply(200, answer(ok));
    await appTester(App.creates.reverse_geocode.operation.perform, {
      authData,
      inputData: { lat: 30.5, lon: -97.1, inside_parcel: 'false' },
    });
  });

  it('refuses a coordinate out of range without a call', async () => {
    await expect(
      appTester(App.creates.reverse_geocode.operation.perform, { authData, inputData: { lat: '95', lon: '0' } })
    ).rejects.toThrow(/Latitude/);
  });
});

describe('Find Address Location', () => {
  it('returns the answer when it has a point', async () => {
    nock(API).post('/v1/geocode', { zip: '78701' }).reply(200, answer({ ...ok, code: 'APPROXIMATE', accuracy: 'zip' }));
    const results = await appTester(App.searches.find_address.operation.perform, { authData, inputData: { zip: '78701' } });
    expect(results).toHaveLength(1);
    expect(results[0].accuracy).toBe('zip');
  });

  it('returns nothing for NO_MATCH and AMBIGUOUS', async () => {
    nock(API).post('/v1/geocode').reply(200, answer({ code: 'NO_MATCH', confidence: 0 }));
    nock(API).post('/v1/geocode').reply(200, answer({ code: 'AMBIGUOUS', confidence: 0, candidates: [] }));
    for (let i = 0; i < 2; i++) {
      const results = await appTester(App.searches.find_address.operation.perform, {
        authData,
        inputData: { address: '1 Nowhere Rd, ZZ' },
      });
      expect(results).toEqual([]);
    }
  });
});

describe('Find Parcel', () => {
  const parcelBody = {
    request_id: 'rp',
    parcel: {
      parcel_id: '99001.12-0034',
      county_fips: '99001',
      geometry: { type: 'Polygon', coordinates: [[[-139.9991, 30.0001], [-139.9988, 30.0001], [-139.9991, 30.0001]]] },
      buildings: [{ rooftop: true, area_m2: 180.5 }],
    },
    data_version: '2026m12d',
    code_version: '0.1.0',
    attribution: ['Public parcel, building footprint and address data'],
  };

  it('encodes the id into the path and flattens the parcel', async () => {
    nock(API).get('/v1/parcels/99001~ab%2Fc').reply(200, parcelBody);
    const results = await appTester(App.searches.find_parcel.operation.perform, {
      authData,
      inputData: { parcel_id: '99001~ab/c' },
    });
    expect(results).toHaveLength(1);
    expect(results[0].id).toBe('99001.12-0034');
    expect(results[0].building_count).toBe(1);
    expect(JSON.parse(results[0].geometry_json).type).toBe('Polygon');
  });

  it('returns nothing on 404 and raises other errors', async () => {
    nock(API).get('/v1/parcels/99001.none').reply(404, { error: { code: 'not_found', message: 'No such parcel.', request_id: 'r404' } });
    const results = await appTester(App.searches.find_parcel.operation.perform, {
      authData,
      inputData: { parcel_id: '99001.none' },
    });
    expect(results).toEqual([]);

    nock(API).get('/v1/parcels/bad').reply(400, { error: { code: 'bad_request', message: 'Cannot read this id.', request_id: 'r400' } });
    await expect(
      appTester(App.searches.find_parcel.operation.perform, { authData, inputData: { parcel_id: 'bad' } })
    ).rejects.toThrow(/Cannot read this id/);
  });
});
