import {
	IDataObject,
	IExecuteFunctions,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
	NodeOperationError,
} from 'n8n-workflow';

const MCP_URL = 'https://transgreen.io/mcp';

async function mcpCall(
	ctx: IExecuteFunctions,
	itemIndex: number,
	tool: string,
	args: Record<string, unknown>,
): Promise<IDataObject> {
	const response = await ctx.helpers.httpRequestWithAuthentication.call(
		ctx,
		'transGreenApi',
		{
			method: 'POST',
			url: MCP_URL,
			headers: { 'Content-Type': 'application/json' },
			body: {
				jsonrpc: '2.0',
				id: 1,
				method: 'tools/call',
				params: { name: tool, arguments: args },
			},
			json: true,
		},
	);

	if (response?.error) {
		throw new NodeOperationError(
			ctx.getNode(),
			`MCP error ${response.error.code}: ${response.error.message}`,
			{ itemIndex },
		);
	}

	const text = response?.result?.content?.[0]?.text;
	if (typeof text !== 'string') {
		throw new NodeOperationError(ctx.getNode(), 'Unexpected MCP response — missing content', {
			itemIndex,
		});
	}

	let output: IDataObject;
	try {
		output = JSON.parse(text) as IDataObject;
	} catch {
		throw new NodeOperationError(ctx.getNode(), 'Non-JSON MCP response', { itemIndex });
	}

	if (output.success === false) {
		throw new NodeOperationError(
			ctx.getNode(),
			(output.message as string) || (output.error as string) || 'TransGreen error',
			{ itemIndex },
		);
	}

	return output;
}

export class TransGreen implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'TransGreen',
		name: 'transGreen',
		icon: 'file:tg-feather.svg',
		group: ['transform'],
		version: 1,
		usableAsTool: true,
		subtitle: '={{$parameter["operation"]}}',
		description:
			'Seal documents or bare SHA-256 fingerprints — RFC 3161 timestamps, inclusion in a daily Merkle root timestamped by a qualified eIDAS trust service and anchored on Solana. Verification is free and independent.',
		defaults: {
			name: 'TransGreen',
		},
		inputs: ['main'],
		outputs: ['main'],
		credentials: [
			{
				name: 'transGreenApi',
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
						name: 'Seal a Document',
						value: 'certifyDocument',
						description:
							'Certify a complete file (n8n binary) — RFC 3161 timestamp, PDF certificate, daily eIDAS-qualified inclusion',
						action: 'Seal a document',
					},
					{
						name: 'Seal a Fingerprint',
						value: 'certifyHash',
						description:
							'Certify a bare SHA-256 hash — the file never leaves your infrastructure',
						action: 'Seal a SHA-256 fingerprint',
					},
					{
						name: 'Verify a Certificate',
						value: 'verifyCertificate',
						description: 'Verify a certificate by its ID (TRV-…) — public access, no account needed',
						action: 'Verify a certificate',
					},
					{
						name: 'Get a Certificate',
						value: 'getCertificate',
						description: 'Retrieve full details of a certificate from your account',
						action: 'Get a certificate',
					},
					{
						name: 'Sign the Registry',
						value: 'rateService',
						description:
							'Seal a usage review into the public registry — verifiable proof of actual use',
						action: 'Sign the registry',
					},
					{
						name: 'Credits Balance',
						value: 'creditsBalance',
						description: 'Check the credits balance of the account',
						action: 'Get credits balance',
					},
					{
						name: 'List Certificates',
						value: 'listCertificates',
						description: 'List the recent certificates of the account',
						action: 'List certificates',
					},
				],
				default: 'certifyHash',
			},
			// --- certifyHash ---
			{
				displayName: 'SHA-256 Fingerprint',
				name: 'sha256',
				type: 'string',
				required: true,
				displayOptions: { show: { operation: ['certifyHash'] } },
				default: '',
				placeholder: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
				description: '64-character hexadecimal fingerprint of the document to seal',
			},
			{
				displayName: 'Document Name',
				name: 'filename',
				type: 'string',
				displayOptions: { show: { operation: ['certifyHash'] } },
				default: '',
				description: 'Indicative name kept on record (never the content)',
			},
			// --- certifyDocument ---
			{
				displayName: 'Binary Property',
				name: 'binaryPropertyName',
				type: 'string',
				required: true,
				displayOptions: { show: { operation: ['certifyDocument'] } },
				default: 'data',
				description: 'Name of the binary property containing the file to seal',
			},
			{
				displayName: 'File Name',
				name: 'docFilename',
				type: 'string',
				displayOptions: { show: { operation: ['certifyDocument'] } },
				default: '',
				description: 'File name (inferred from the binary property if empty)',
			},
			// --- verify / get ---
			{
				displayName: 'Certificate ID',
				name: 'certId',
				type: 'string',
				required: true,
				displayOptions: {
					show: { operation: ['verifyCertificate', 'getCertificate', 'rateService'] },
				},
				default: '',
				placeholder: 'TRV-XXXXXXXXXXXX',
			},
			// --- rateService ---
			{
				displayName: 'Level',
				name: 'level',
				type: 'options',
				required: true,
				displayOptions: { show: { operation: ['rateService'] } },
				options: [
					{ name: '🟢 Promise kept', value: 'green' },
					{ name: '🟠 Mixed', value: 'orange' },
					{ name: '🔴 Promise broken', value: 'red' },
				],
				default: 'green',
			},
			{
				displayName: 'Publish to Registry',
				name: 'publish',
				type: 'boolean',
				displayOptions: { show: { operation: ['rateService'] } },
				default: true,
				description: 'Make the review visible in the verifiable public registry',
			},
			// --- listCertificates ---
			{
				displayName: 'Limit',
				name: 'limit',
				type: 'number',
				displayOptions: { show: { operation: ['listCertificates'] } },
				default: 20,
				description: 'Maximum number of certificates returned',
			},
		],
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];

		for (let i = 0; i < items.length; i++) {
			const operation = this.getNodeParameter('operation', i) as string;
			let output: Record<string, unknown>;

			try {
				switch (operation) {
					case 'certifyHash': {
						const sha256 = (this.getNodeParameter('sha256', i) as string)
							.trim()
							.toLowerCase();
						const filename = (this.getNodeParameter('filename', i) as string).trim();
						const args: Record<string, unknown> = { sha256 };
						if (filename) args.filename = filename;
						output = await mcpCall(this, i, 'certify_hash', args);
						break;
					}

					case 'certifyDocument': {
						const binaryPropertyName = this.getNodeParameter(
							'binaryPropertyName',
							i,
						) as string;
						const binaryData = items[i].binary?.[binaryPropertyName];
						if (!binaryData) {
							throw new NodeOperationError(
								this.getNode(),
								`No binary data in property "${binaryPropertyName}" — connect a node that outputs a file, or use "Seal a Fingerprint" for a bare hash`,
								{ itemIndex: i },
							);
						}
						const buffer = await this.helpers.getBinaryDataBuffer(i, binaryPropertyName);
						let filename = (this.getNodeParameter('docFilename', i) as string).trim();
						if (!filename) filename = binaryData.fileName || 'document.bin';
						output = await mcpCall(this, i, 'certify_document', {
							content_base64: buffer.toString('base64'),
							filename,
						});
						break;
					}

					case 'verifyCertificate': {
						const certId = (this.getNodeParameter('certId', i) as string).trim();
						output = await mcpCall(this, i, 'verify_certificate', { cert_id: certId });
						break;
					}

					case 'getCertificate': {
						const certId = (this.getNodeParameter('certId', i) as string).trim();
						output = await mcpCall(this, i, 'get_certificate', { cert_id: certId });
						break;
					}

					case 'rateService': {
						const certId = (this.getNodeParameter('certId', i) as string).trim();
						const level = this.getNodeParameter('level', i) as string;
						const publish = this.getNodeParameter('publish', i) as boolean;
						output = await mcpCall(this, i, 'rate_service', {
							cert_id: certId,
							level,
							publish,
						});
						break;
					}

					case 'creditsBalance': {
						output = await mcpCall(this, i, 'credits_balance', {});
						break;
					}

					case 'listCertificates': {
						const limit = this.getNodeParameter('limit', i) as number;
						output = await mcpCall(this, i, 'list_certificates', { limit });
						break;
					}

					default:
						throw new NodeOperationError(this.getNode(), `Unknown operation: ${operation}`, {
							itemIndex: i,
						});
				}

				returnData.push({ json: output as IDataObject, pairedItem: { item: i } });
			} catch (error) {
				if (this.continueOnFail()) {
					returnData.push({
						json: { error: (error as Error).message },
						pairedItem: { item: i },
					});
					continue;
				}
				throw error;
			}
		}

		return [returnData];
	}
}
