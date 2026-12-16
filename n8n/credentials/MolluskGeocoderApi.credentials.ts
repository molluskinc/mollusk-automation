import type {
	IAuthenticateGeneric,
	Icon,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class MolluskGeocoderApi implements ICredentialType {
	name = 'molluskGeocoderApi';

	displayName = 'Mollusk Geocoder API';

	icon: Icon = { light: 'file:../icons/mollusk.svg', dark: 'file:../icons/mollusk.dark.svg' };

	documentationUrl = 'https://geocoder.mollusk.io/docs';

	properties: INodeProperties[] = [
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			required: true,
			description:
				'An API key from your Mollusk Geocoder dashboard. A test key (mgk_test_...) answers from sample data and is never counted.',
		},
		{
			displayName: 'Base URL',
			name: 'baseUrl',
			type: 'string',
			default: 'https://geocoder.mollusk.io',
			description: 'Leave as is unless you were given another address for the API',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				Authorization: '=Bearer {{$credentials.apiKey}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: '={{$credentials.baseUrl}}',
			url: '/v1/usage',
			method: 'GET',
		},
	};
}
