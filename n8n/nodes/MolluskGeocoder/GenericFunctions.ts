import type { IDataObject, IHttpRequestMethods } from 'n8n-workflow';

export type Operation = 'geocode' | 'reverseGeocode' | 'getParcel';

export interface GeocodeParams {
	inputMode: 'oneLine' | 'parts' | 'candidate';
	address?: string;
	street?: string;
	candidateId?: string;
	additionalFields?: {
		unit?: string;
		city?: string;
		county?: string;
		state?: string;
		zip?: string;
	};
}

export interface ReverseParams {
	latitude: number;
	longitude: number;
	insideParcel?: boolean;
}

export interface ParcelParams {
	parcelId: string;
}

export interface BuiltRequest {
	method: IHttpRequestMethods;
	url: string;
	body?: IDataObject;
}

export const DEFAULT_BASE_URL = 'https://geocoder.mollusk.io';

const PART_FIELDS = ['unit', 'city', 'county', 'state', 'zip'] as const;

function clean(value: unknown): string | undefined {
	if (value === undefined || value === null) return undefined;
	const text = String(value).trim();
	return text === '' ? undefined : text;
}

/** The base URL from the credential, without a trailing slash. */
export function normalizeBaseUrl(baseUrl: unknown): string {
	const text = clean(baseUrl) ?? DEFAULT_BASE_URL;
	return text.replace(/\/+$/, '');
}

/**
 * The JSON body of POST /v1/geocode. The API refuses unknown fields and empty
 * values add nothing, so only the fields that have a value are sent.
 */
export function buildGeocodeBody(params: GeocodeParams): IDataObject {
	const body: IDataObject = {};
	if (params.inputMode === 'candidate') {
		const candidateId = clean(params.candidateId);
		if (!candidateId) throw new Error('Candidate ID is required');
		body.candidate_id = candidateId;
		return body;
	}
	if (params.inputMode === 'parts') {
		const street = clean(params.street);
		if (!street) throw new Error('Street is required');
		body.street = street;
	} else {
		const address = clean(params.address);
		if (!address) throw new Error('Address is required');
		body.address = address;
	}
	const extra = params.additionalFields ?? {};
	for (const field of PART_FIELDS) {
		const value = clean(extra[field]);
		if (value !== undefined) body[field] = value;
	}
	return body;
}

export function buildReverseBody(params: ReverseParams): IDataObject {
	const lat = Number(params.latitude);
	const lon = Number(params.longitude);
	if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
		throw new Error('Latitude must be a number from -90 to 90');
	}
	if (!Number.isFinite(lon) || lon < -180 || lon > 180) {
		throw new Error('Longitude must be a number from -180 to 180');
	}
	const body: IDataObject = { lat, lon };
	if (params.insideParcel) body.inside_parcel = true;
	return body;
}

export function buildParcelPath(params: ParcelParams): string {
	const parcelId = clean(params.parcelId);
	if (!parcelId) throw new Error('Parcel ID is required');
	return `/v1/parcels/${encodeURIComponent(parcelId)}`;
}

export function buildRequest(
	operation: Operation,
	params: GeocodeParams | ReverseParams | ParcelParams,
): BuiltRequest {
	switch (operation) {
		case 'geocode':
			return {
				method: 'POST',
				url: '/v1/geocode',
				body: buildGeocodeBody(params as GeocodeParams),
			};
		case 'reverseGeocode':
			return {
				method: 'POST',
				url: '/v1/reverse',
				body: buildReverseBody(params as ReverseParams),
			};
		case 'getParcel':
			return { method: 'GET', url: buildParcelPath(params as ParcelParams) };
		default:
			throw new Error(`Unknown operation: ${String(operation)}`);
	}
}

/**
 * With simplify on, one flat item: the answer's fields (or the parcel's) beside
 * request_id, data_version, code_version and attribution. Off, the body as sent.
 */
export function shapeOutput(
	operation: Operation,
	response: IDataObject,
	simplify: boolean,
): IDataObject {
	if (!simplify) return response;
	const key = operation === 'getParcel' ? 'parcel' : 'result';
	const inner = response[key];
	if (inner === null || typeof inner !== 'object' || Array.isArray(inner)) return response;
	return {
		...(inner as IDataObject),
		request_id: response.request_id,
		data_version: response.data_version,
		code_version: response.code_version,
		attribution: response.attribution,
	};
}
