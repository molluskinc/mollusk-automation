'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {
	buildRequest,
	buildGeocodeBody,
	normalizeBaseUrl,
	shapeOutput,
} = require('../dist/nodes/MolluskGeocoder/GenericFunctions.js');

test('geocode one line sends only address and the filled parts', () => {
	const req = buildRequest('geocode', {
		inputMode: 'oneLine',
		address: '  10 Main St, Springfield, ZZ 00001 ',
		additionalFields: { unit: 'Apt 4', city: '', zip: ' ' },
	});
	assert.deepEqual(req, {
		method: 'POST',
		url: '/v1/geocode',
		body: { address: '10 Main St, Springfield, ZZ 00001', unit: 'Apt 4' },
	});
});

test('geocode parts sends street with each part', () => {
	const body = buildGeocodeBody({
		inputMode: 'parts',
		street: '10 Main St',
		address: 'ignored in parts mode',
		additionalFields: { city: 'Springfield', county: '99001', state: 'ZZ', zip: '00001' },
	});
	assert.deepEqual(body, {
		street: '10 Main St',
		city: 'Springfield',
		county: '99001',
		state: 'ZZ',
		zip: '00001',
	});
	assert.equal('address' in body, false);
});

test('geocode candidate sends candidate_id alone', () => {
	const body = buildGeocodeBody({
		inputMode: 'candidate',
		candidateId: 'c1.ZZ.99001.main_20st.10.00001',
		additionalFields: { city: 'Springfield' },
	});
	assert.deepEqual(body, { candidate_id: 'c1.ZZ.99001.main_20st.10.00001' });
});

test('geocode refuses an empty input before any call', () => {
	assert.throws(() => buildGeocodeBody({ inputMode: 'oneLine', address: '  ' }), /Address is required/);
	assert.throws(() => buildGeocodeBody({ inputMode: 'parts', street: '' }), /Street is required/);
	assert.throws(() => buildGeocodeBody({ inputMode: 'candidate' }), /Candidate ID is required/);
});

test('reverse sends lat and lon, and inside_parcel only when on', () => {
	assert.deepEqual(buildRequest('reverseGeocode', { latitude: 30.00018, longitude: -139.99896 }), {
		method: 'POST',
		url: '/v1/reverse',
		body: { lat: 30.00018, lon: -139.99896 },
	});
	assert.deepEqual(
		buildRequest('reverseGeocode', { latitude: '30.5', longitude: '-97.1', insideParcel: true }).body,
		{ lat: 30.5, lon: -97.1, inside_parcel: true },
	);
});

test('reverse refuses coordinates out of range', () => {
	assert.throws(() => buildRequest('reverseGeocode', { latitude: 91, longitude: 0 }), /Latitude/);
	assert.throws(() => buildRequest('reverseGeocode', { latitude: 0, longitude: -181 }), /Longitude/);
	assert.throws(() => buildRequest('reverseGeocode', { latitude: 'x', longitude: 0 }), /Latitude/);
});

test('get parcel encodes the id into the path', () => {
	assert.deepEqual(buildRequest('getParcel', { parcelId: '99001.12-0034' }), {
		method: 'GET',
		url: '/v1/parcels/99001.12-0034',
	});
	assert.equal(buildRequest('getParcel', { parcelId: '99001~ab/c' }).url, '/v1/parcels/99001~ab%2Fc');
	assert.throws(() => buildRequest('getParcel', { parcelId: '' }), /Parcel ID is required/);
});

test('base URL defaults and loses trailing slashes', () => {
	assert.equal(normalizeBaseUrl(undefined), 'https://geocoder.mollusk.io');
	assert.equal(normalizeBaseUrl('https://example.test//'), 'https://example.test');
});

test('simplify flattens the answer with its versions and attribution', () => {
	const response = {
		request_id: 'r1',
		result: { code: 'OK', lat: 30, lon: -139.9, confidence: 0.9 },
		data_version: '2026m12d',
		code_version: '0.1.0',
		attribution: ['Public parcel, building footprint and address data'],
	};
	assert.deepEqual(shapeOutput('geocode', response, true), {
		code: 'OK',
		lat: 30,
		lon: -139.9,
		confidence: 0.9,
		request_id: 'r1',
		data_version: '2026m12d',
		code_version: '0.1.0',
		attribution: ['Public parcel, building footprint and address data'],
	});
	assert.equal(shapeOutput('geocode', response, false), response);
	const parcel = { request_id: 'r2', parcel: { parcel_id: '99001.1', buildings: [] }, data_version: 'd', code_version: 'c', attribution: [] };
	assert.equal(shapeOutput('getParcel', parcel, true).parcel_id, '99001.1');
});
