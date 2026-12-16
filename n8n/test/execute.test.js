'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { MolluskGeocoder } = require('../dist/nodes/MolluskGeocoder/MolluskGeocoder.node.js');
const { MolluskGeocoderApi } = require('../dist/credentials/MolluskGeocoderApi.credentials.js');

// A minimal stand-in for n8n's IExecuteFunctions: parameters per item, the
// credential, and a recorder in place of httpRequestWithAuthentication.
function fakeContext(itemParams, { response, failWith, continueOnFail = false } = {}) {
	const calls = [];
	const ctx = {
		calls,
		getInputData: () => itemParams.map(() => ({ json: {} })),
		getNodeParameter: (name, i, fallback) => {
			const value = itemParams[i][name];
			return value === undefined ? fallback : value;
		},
		getCredentials: async () => ({ apiKey: 'mgk_test_placeholder', baseUrl: 'https://geocoder.mollusk.io/' }),
		getNode: () => ({ name: 'Mollusk Geocoder', type: 'molluskGeocoder', typeVersion: 1, parameters: {} }),
		continueOnFail: () => continueOnFail,
		helpers: {
			httpRequestWithAuthentication: async function (credentialName, options) {
				calls.push({ credentialName, options });
				if (failWith) throw failWith;
				return response;
			},
		},
	};
	return ctx;
}

const answer = {
	request_id: 'r1',
	result: { code: 'OK', accuracy: 'rooftop', lat: 30.000203, lon: -139.998951, confidence: 0.85 },
	data_version: '2026m12d',
	code_version: '0.1.0',
	attribution: ['Public parcel, building footprint and address data'],
};

test('geocode calls POST /v1/geocode with the credential and a clean body', async () => {
	const ctx = fakeContext(
		[{ operation: 'geocode', inputMode: 'oneLine', address: '10 Main St, Springfield, ZZ 00001', additionalFields: { unit: '' } }],
		{ response: answer },
	);
	const [out] = await new MolluskGeocoder().execute.call(ctx);
	assert.equal(ctx.calls.length, 1);
	assert.equal(ctx.calls[0].credentialName, 'molluskGeocoderApi');
	assert.deepEqual(ctx.calls[0].options, {
		method: 'POST',
		baseURL: 'https://geocoder.mollusk.io',
		url: '/v1/geocode',
		headers: { Accept: 'application/json' },
		json: true,
		body: { address: '10 Main St, Springfield, ZZ 00001' },
	});
	assert.equal(out[0].json.code, 'OK');
	assert.equal(out[0].json.data_version, '2026m12d');
	assert.deepEqual(out[0].pairedItem, { item: 0 });
});

test('one call per item, each with its own operation', async () => {
	const ctx = fakeContext(
		[
			{ operation: 'reverseGeocode', latitude: 30.00018, longitude: -139.99896, reverseOptions: { insideParcel: true }, simplify: false },
			{ operation: 'getParcel', parcelId: '99001.12-0034' },
		],
		{ response: answer },
	);
	const [out] = await new MolluskGeocoder().execute.call(ctx);
	assert.equal(out.length, 2);
	assert.equal(ctx.calls[0].options.url, '/v1/reverse');
	assert.deepEqual(ctx.calls[0].options.body, { lat: 30.00018, lon: -139.99896, inside_parcel: true });
	assert.equal(out[0].json, answer);
	assert.equal(ctx.calls[1].options.method, 'GET');
	assert.equal(ctx.calls[1].options.url, '/v1/parcels/99001.12-0034');
	assert.equal('body' in ctx.calls[1].options, false);
});

test('a bad input makes no call; with continue on fail it becomes an error item', async () => {
	const ctx = fakeContext([{ operation: 'reverseGeocode', latitude: 120, longitude: 0 }], { continueOnFail: true });
	const [out] = await new MolluskGeocoder().execute.call(ctx);
	assert.equal(ctx.calls.length, 0);
	assert.match(out[0].json.error, /Latitude/);

	const strict = fakeContext([{ operation: 'getParcel', parcelId: '' }]);
	await assert.rejects(new MolluskGeocoder().execute.call(strict), /Parcel ID is required/);
});

test('an API error is raised, or passed on with continue on fail', async () => {
	const apiError = Object.assign(new Error('Request failed with status code 401'), {
		httpCode: '401',
		description: 'invalid_key',
	});
	const ctx = fakeContext([{ operation: 'geocode', inputMode: 'parts', street: '10 Main St' }], { failWith: apiError });
	await assert.rejects(new MolluskGeocoder().execute.call(ctx));

	const soft = fakeContext([{ operation: 'geocode', inputMode: 'parts', street: '10 Main St' }], {
		failWith: apiError,
		continueOnFail: true,
	});
	const [out] = await new MolluskGeocoder().execute.call(soft);
	assert.match(out[0].json.error, /401/);
});

test('credential sends the key as a Bearer header and tests with GET /v1/usage', () => {
	const cred = new MolluskGeocoderApi();
	assert.equal(cred.name, 'molluskGeocoderApi');
	assert.equal(cred.authenticate.properties.headers.Authorization, '=Bearer {{$credentials.apiKey}}');
	assert.equal(cred.test.request.method, 'GET');
	assert.equal(cred.test.request.url, '/v1/usage');
	assert.equal(cred.test.request.baseURL, '={{$credentials.baseUrl}}');
	assert.equal(cred.properties.find((p) => p.name === 'apiKey').typeOptions.password, true);
});

test('node description lists the three operations', () => {
	const desc = new MolluskGeocoder().description;
	const op = desc.properties.find((p) => p.name === 'operation');
	assert.deepEqual(op.options.map((o) => o.value).sort(), ['geocode', 'getParcel', 'reverseGeocode']);
	assert.equal(desc.credentials[0].name, 'molluskGeocoderApi');
	assert.equal(desc.usableAsTool, true);
});
