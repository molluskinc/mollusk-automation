import {
	NodeApiError,
	NodeConnectionTypes,
	NodeOperationError,
	type IDataObject,
	type IExecuteFunctions,
	type IHttpRequestOptions,
	type INodeExecutionData,
	type INodeType,
	type INodeTypeDescription,
	type JsonObject,
} from 'n8n-workflow';
import {
	buildRequest,
	normalizeBaseUrl,
	shapeOutput,
	type GeocodeParams,
	type Operation,
	type ParcelParams,
	type ReverseParams,
} from './GenericFunctions';

// Programmatic style rather than declarative: the geocode body must carry only
// the fields that have a value (the API refuses unknown or conflicting fields),
// inputs are checked before a record is spent, and the answer is flattened.
export class MolluskGeocoder implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Mollusk Geocoder',
		name: 'molluskGeocoder',
		icon: { light: 'file:../../icons/mollusk.svg', dark: 'file:../../icons/mollusk.dark.svg' },
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["operation"]}}',
		description: 'Geocode US addresses, find the address at a coordinate, and get parcels',
		defaults: {
			name: 'Mollusk Geocoder',
		},
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [
			{
				name: 'molluskGeocoderApi',
				required: true,
			},
		],
		properties: [
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				options: [
					{
						name: 'Geocode',
						value: 'geocode',
						description: 'Find the point of a US address',
						action: 'Geocode an address',
					},
					{
						name: 'Get Parcel',
						value: 'getParcel',
						description: 'Get the boundary and the buildings of a parcel',
						action: 'Get a parcel',
					},
					{
						name: 'Reverse Geocode',
						value: 'reverseGeocode',
						description: 'Find the address at a latitude and longitude',
						action: 'Reverse geocode a coordinate',
					},
				],
				default: 'geocode',
			},

			// Geocode
			{
				displayName: 'Input',
				name: 'inputMode',
				type: 'options',
				required: true,
				noDataExpression: true,
				displayOptions: { show: { operation: ['geocode'] } },
				options: [
					{
						name: 'One Line',
						value: 'oneLine',
						description: 'The whole address in one line',
					},
					{
						name: 'Parts',
						value: 'parts',
						description:
							'House number and street, with city, county, state or ZIP as further fields',
					},
					{
						name: 'Candidate ID',
						value: 'candidate',
						description: 'A candidate_id from an AMBIGUOUS answer',
					},
				],
				default: 'oneLine',
			},
			{
				displayName: 'Address',
				name: 'address',
				type: 'string',
				required: true,
				default: '',
				placeholder: '10 Main St, Springfield, ZZ 00001',
				description:
					'The whole address in one line. A ZIP or a city and state alone answers at its centre.',
				displayOptions: { show: { operation: ['geocode'], inputMode: ['oneLine'] } },
			},
			{
				displayName: 'Street',
				name: 'street',
				type: 'string',
				required: true,
				default: '',
				placeholder: '10 Main St',
				description: 'House number and street',
				displayOptions: { show: { operation: ['geocode'], inputMode: ['parts'] } },
			},
			{
				displayName: 'Candidate ID',
				name: 'candidateId',
				type: 'string',
				required: true,
				default: '',
				description: 'From the candidates of an AMBIGUOUS answer',
				displayOptions: { show: { operation: ['geocode'], inputMode: ['candidate'] } },
			},
			{
				displayName: 'Additional Fields',
				name: 'additionalFields',
				type: 'collection',
				placeholder: 'Add Field',
				default: {},
				displayOptions: { show: { operation: ['geocode'], inputMode: ['oneLine', 'parts'] } },
				options: [
					{
						displayName: 'City',
						name: 'city',
						type: 'string',
						default: '',
					},
					{
						displayName: 'County',
						name: 'county',
						type: 'string',
						default: '',
						description: 'The county name (with state) or its 5-digit FIPS code',
					},
					{
						displayName: 'State',
						name: 'state',
						type: 'string',
						default: '',
						description: 'The two-letter code or the name',
					},
					{
						displayName: 'Unit',
						name: 'unit',
						type: 'string',
						default: '',
						description: 'Returned as given, never matched. At most 40 bytes.',
					},
					{
						displayName: 'ZIP',
						name: 'zip',
						type: 'string',
						default: '',
					},
				],
			},

			// Reverse geocode
			{
				displayName: 'Latitude',
				name: 'latitude',
				type: 'number',
				required: true,
				default: 0,
				typeOptions: { minValue: -90, maxValue: 90, numberPrecision: 6 },
				displayOptions: { show: { operation: ['reverseGeocode'] } },
			},
			{
				displayName: 'Longitude',
				name: 'longitude',
				type: 'number',
				required: true,
				default: 0,
				typeOptions: { minValue: -180, maxValue: 180, numberPrecision: 6 },
				displayOptions: { show: { operation: ['reverseGeocode'] } },
			},
			{
				displayName: 'Additional Options',
				name: 'reverseOptions',
				type: 'collection',
				placeholder: 'Add Option',
				default: {},
				displayOptions: { show: { operation: ['reverseGeocode'] } },
				options: [
					{
						displayName: 'Inside Parcel',
						name: 'insideParcel',
						type: 'boolean',
						default: false,
						description:
							'Whether to answer with an address of the parcel at the point, and that parcel, when there is one',
					},
				],
			},

			// Get parcel
			{
				displayName: 'Parcel ID',
				name: 'parcelId',
				type: 'string',
				required: true,
				default: '',
				placeholder: '99001.12-0034',
				description: 'The parcel_id of a geocode or reverse geocode answer',
				displayOptions: { show: { operation: ['getParcel'] } },
			},

			{
				displayName: 'Simplify',
				name: 'simplify',
				type: 'boolean',
				default: true,
				description:
					'Whether to return the answer as one flat item instead of the full response body',
			},
		],
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];
		const credentials = await this.getCredentials('molluskGeocoderApi');
		const baseURL = normalizeBaseUrl(credentials.baseUrl);

		for (let i = 0; i < items.length; i++) {
			const operation = this.getNodeParameter('operation', i) as Operation;
			let request;
			try {
				let params: GeocodeParams | ReverseParams | ParcelParams;
				if (operation === 'geocode') {
					const inputMode = this.getNodeParameter('inputMode', i) as GeocodeParams['inputMode'];
					params = {
						inputMode,
						address:
							inputMode === 'oneLine' ? (this.getNodeParameter('address', i) as string) : undefined,
						street:
							inputMode === 'parts' ? (this.getNodeParameter('street', i) as string) : undefined,
						candidateId:
							inputMode === 'candidate'
								? (this.getNodeParameter('candidateId', i) as string)
								: undefined,
						additionalFields:
							inputMode === 'candidate'
								? {}
								: (this.getNodeParameter(
										'additionalFields',
										i,
										{},
									) as GeocodeParams['additionalFields']),
					};
				} else if (operation === 'reverseGeocode') {
					params = {
						latitude: this.getNodeParameter('latitude', i) as number,
						longitude: this.getNodeParameter('longitude', i) as number,
						insideParcel: Boolean(
							(this.getNodeParameter('reverseOptions', i, {}) as IDataObject).insideParcel,
						),
					};
				} else {
					params = { parcelId: this.getNodeParameter('parcelId', i) as string };
				}
				request = buildRequest(operation, params);
			} catch (error) {
				if (this.continueOnFail()) {
					returnData.push({ json: { error: (error as Error).message }, pairedItem: { item: i } });
					continue;
				}
				throw new NodeOperationError(this.getNode(), error as Error, { itemIndex: i });
			}

			const options: IHttpRequestOptions = {
				method: request.method,
				baseURL,
				url: request.url,
				headers: { Accept: 'application/json' },
				json: true,
			};
			if (request.body) options.body = request.body;

			try {
				const response = (await this.helpers.httpRequestWithAuthentication.call(
					this,
					'molluskGeocoderApi',
					options,
				)) as IDataObject;
				const simplify = this.getNodeParameter('simplify', i, true) as boolean;
				returnData.push({
					json: shapeOutput(operation, response, simplify),
					pairedItem: { item: i },
				});
			} catch (error) {
				if (this.continueOnFail()) {
					returnData.push({ json: { error: (error as Error).message }, pairedItem: { item: i } });
					continue;
				}
				throw new NodeApiError(this.getNode(), error as JsonObject, { itemIndex: i });
			}
		}

		return [returnData];
	}
}
