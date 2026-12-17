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
			`Erreur MCP ${response.error.code}: ${response.error.message}`,
			{ itemIndex },
		);
	}

	const text = response?.result?.content?.[0]?.text;
	if (typeof text !== 'string') {
		throw new NodeOperationError(ctx.getNode(), 'Réponse MCP inattendue — contenu absent', {
			itemIndex,
		});
	}

	let output: IDataObject;
	try {
		output = JSON.parse(text) as IDataObject;
	} catch {
		throw new NodeOperationError(ctx.getNode(), 'Réponse MCP non JSON', { itemIndex });
	}

	if (output.success === false) {
		throw new NodeOperationError(
			ctx.getNode(),
			(output.message as string) || (output.error as string) || 'Erreur TransGreen',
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
			'Scellez documents et données avec horodatage qualifié eIDAS (art. 41-42) et ancrage blockchain quotidien — la preuve européenne en 32 octets',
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
				displayName: 'Opération',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				options: [
					{
						name: 'Sceller un Document',
						value: 'certifyDocument',
						description:
							'Certifie un fichier complet (binaire n8n) — horodatage RFC 3161, certificat PDF, ancrage quotidien eIDAS',
						action: 'Sceller un document',
					},
					{
						name: 'Sceller une Empreinte',
						value: 'certifyHash',
						description:
							'Certifie un hash SHA-256 seul — le fichier ne quitte jamais votre infrastructure',
						action: 'Sceller une empreinte sha 256',
					},
					{
						name: 'Vérifier un Certificat',
						value: 'verifyCertificate',
						description: 'Vérifie un certificat par son identifiant (TGC-…) — accès public',
						action: 'Vérifier un certificat',
					},
					{
						name: 'Consulter un Certificat',
						value: 'getCertificate',
						description: 'Récupère le détail complet d\u2019un certificat de votre compte',
						action: 'Consulter un certificat',
					},
					{
						name: 'Signer le Registre',
						value: 'rateService',
						description:
							'Dépose un avis scellé dans le registre public — preuve d\u2019usage réel, vérifiable',
						action: 'Signer le registre',
					},
					{
						name: 'Solde de Crédits',
						value: 'creditsBalance',
						description: 'Consulte le solde de crédits du compte',
						action: 'Solde de crédits',
					},
					{
						name: 'Lister mes Certificats',
						value: 'listCertificates',
						description: 'Liste les certificats récents du compte',
						action: 'Lister mes certificats',
					},
				],
				default: 'certifyHash',
			},
			// --- certifyHash ---
			{
				displayName: 'Empreinte SHA-256',
				name: 'sha256',
				type: 'string',
				required: true,
				displayOptions: { show: { operation: ['certifyHash'] } },
				default: '',
				placeholder: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
				description: 'Empreinte hexadécimale de 64 caractères du document à sceller',
			},
			{
				displayName: 'Nom du Document',
				name: 'filename',
				type: 'string',
				displayOptions: { show: { operation: ['certifyHash'] } },
				default: '',
				description: 'Nom indicatif conservé au dossier (jamais le contenu)',
			},
			// --- certifyDocument ---
			{
				displayName: 'Propriété Binaire',
				name: 'binaryPropertyName',
				type: 'string',
				required: true,
				displayOptions: { show: { operation: ['certifyDocument'] } },
				default: 'data',
				description: 'Nom de la propriété binaire contenant le fichier à sceller',
			},
			{
				displayName: 'Nom du Fichier',
				name: 'docFilename',
				type: 'string',
				displayOptions: { show: { operation: ['certifyDocument'] } },
				default: '',
				description: 'Nom du fichier (déduit de la propriété binaire si vide)',
			},
			// --- verify / get ---
			{
				displayName: 'Identifiant du Certificat',
				name: 'certId',
				type: 'string',
				required: true,
				displayOptions: {
					show: { operation: ['verifyCertificate', 'getCertificate', 'rateService'] },
				},
				default: '',
				placeholder: 'TGC-XXXXXXXXXXXX',
			},
			// --- rateService ---
			{
				displayName: 'Niveau',
				name: 'level',
				type: 'options',
				required: true,
				displayOptions: { show: { operation: ['rateService'] } },
				options: [
					{ name: '🟢 Promesse tenue', value: 'green' },
					{ name: '🟠 Mitigé', value: 'orange' },
					{ name: '🔴 Promesse non tenue', value: 'red' },
				],
				default: 'green',
			},
			{
				displayName: 'Publier au Registre',
				name: 'publish',
				type: 'boolean',
				displayOptions: { show: { operation: ['rateService'] } },
				default: true,
				description: 'Rend l\u2019avis visible dans le registre public vérifiable',
			},
			// --- listCertificates ---
			{
				displayName: 'Limite',
				name: 'limit',
				type: 'number',
				displayOptions: { show: { operation: ['listCertificates'] } },
				default: 20,
				description: 'Nombre maximum de certificats retournés',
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
								`Aucune donnee binaire dans la propriete « ${binaryPropertyName} » — connectez un noeud qui produit un fichier, ou utilisez « Sceller une Empreinte » pour un hash seul`,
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
						throw new NodeOperationError(this.getNode(), `Opération inconnue: ${operation}`, {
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
