import {
	IAuthenticateGeneric,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class TransGreenApi implements ICredentialType {
	name = 'transGreenApi';
	displayName = 'TransGreen API';
	documentationUrl = 'https://transgreen.io/mcp';
	properties: INodeProperties[] = [
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			required: true,
			description:
				'Clé MCP TransGreen (tgk_…) — obtenue en libre-service depuis la miniapp TransVert, section API',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				'X-API-Key': '={{$credentials.apiKey}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			method: 'POST',
			baseURL: 'https://transgreen.io',
			url: '/mcp',
			headers: { 'Content-Type': 'application/json' },
			body: {
				jsonrpc: '2.0',
				id: 1,
				method: 'tools/call',
				params: { name: 'credits_balance', arguments: {} },
			},
		},
	};
}
