import {
  IDataObject,
  IExecuteFunctions,
  INodeExecutionData,
  INodeType,
  INodeTypeDescription,
  JsonObject,
  NodeApiError,
  NodeConnectionTypes,
  NodeOperationError,
} from "n8n-workflow";

const API_BASE = "https://transgreen.io/v1";

interface RestOptions {
  method: "GET" | "POST";
  endpoint: string;
  body?: IDataObject;
  qs?: IDataObject;
}

async function restCall(
  ctx: IExecuteFunctions,
  itemIndex: number,
  options: RestOptions,
): Promise<IDataObject> {
  let output: IDataObject;
  try {
    output = (await ctx.helpers.httpRequestWithAuthentication.call(
      ctx,
      "transGreenApi",
      {
        method: options.method,
        url: `${API_BASE}${options.endpoint}`,
        body: options.body,
        qs: options.qs,
        json: true,
      },
    )) as IDataObject;
  } catch (error) {
    throw new NodeApiError(ctx.getNode(), error as JsonObject, { itemIndex });
  }

  if (output?.success === false) {
    throw new NodeOperationError(
      ctx.getNode(),
      (output.message as string) ||
        (output.error as string) ||
        "TransGreen API error",
      { itemIndex },
    );
  }

  return output;
}

export class TransGreen implements INodeType {
  description: INodeTypeDescription = {
    displayName: "TransGreen",
    name: "transGreen",
    icon: { light: "file:tg-feather.svg", dark: "file:tg-feather-dark.svg" },
    group: ["transform"],
    version: 1,
    usableAsTool: true,
    subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
    description:
      "Seal documents or bare SHA-256 fingerprints — RFC 3161 timestamps, inclusion in a daily Merkle root timestamped by a qualified eIDAS trust service and anchored on Solana. Verification is free and independent.",
    defaults: {
      name: "TransGreen",
    },
    inputs: [NodeConnectionTypes.Main],
    outputs: [NodeConnectionTypes.Main],
    credentials: [
      {
        name: "transGreenApi",
        required: true,
      },
    ],
    properties: [
      {
        displayName: "Resource",
        name: "resource",
        type: "options",
        noDataExpression: true,
        options: [
          {
            name: "Account",
            value: "account",
          },
          {
            name: "Certificate",
            value: "certificate",
          },
          {
            name: "Document",
            value: "document",
          },
        ],
        default: "document",
      },
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        noDataExpression: true,
        displayOptions: { show: { resource: ["document"] } },
        options: [
          {
            name: "Seal",
            value: "certifyDocument",
            description:
              "Certify a complete file (n8n binary) — RFC 3161 timestamp, PDF certificate, daily eIDAS-qualified inclusion",
            action: "Seal a document",
          },
          {
            name: "Seal a Fingerprint",
            value: "certifyHash",
            description:
              "Certify a bare SHA-256 hash — the file never leaves your infrastructure",
            action: "Seal a SHA-256 fingerprint",
          },
        ],
        default: "certifyHash",
      },
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        noDataExpression: true,
        displayOptions: { show: { resource: ["certificate"] } },
        options: [
          {
            name: "Get",
            value: "getCertificate",
            description:
              "Retrieve full details of a certificate from your account",
            action: "Get a certificate",
          },
          {
            name: "List",
            value: "listCertificates",
            description: "List the recent certificates of the account",
            action: "List certificates",
          },
          {
            name: "Sign the Registry",
            value: "rateService",
            description:
              "Seal a usage review into the public registry — verifiable proof of actual use",
            action: "Sign the registry",
          },
          {
            name: "Verify",
            value: "verifyCertificate",
            description:
              "Verify a certificate by its ID (TRV-…) — public access, no account needed",
            action: "Verify a certificate",
          },
        ],
        default: "verifyCertificate",
      },
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        noDataExpression: true,
        displayOptions: { show: { resource: ["account"] } },
        options: [
          {
            name: "Credits Balance",
            value: "creditsBalance",
            description: "Check the credits balance of the account",
            action: "Get credits balance",
          },
        ],
        default: "creditsBalance",
      },
      {
        displayName: "SHA-256 Fingerprint",
        name: "sha256",
        type: "string",
        required: true,
        displayOptions: {
          show: { resource: ["document"], operation: ["certifyHash"] },
        },
        default: "",
        placeholder:
          "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        description:
          "64-character hexadecimal fingerprint of the document to seal",
      },
      {
        displayName: "Binary Property",
        name: "binaryPropertyName",
        type: "string",
        required: true,
        displayOptions: {
          show: { resource: ["document"], operation: ["certifyDocument"] },
        },
        default: "data",
        description: "Name of the binary property containing the file to seal",
      },
      {
        displayName: "Additional Fields",
        name: "additionalFields",
        type: "collection",
        placeholder: "Add Field",
        displayOptions: {
          show: {
            resource: ["document"],
            operation: ["certifyDocument", "certifyHash"],
          },
        },
        default: {},
        options: [
          {
            displayName: "Document Name",
            name: "filename",
            type: "string",
            default: "",
            description:
              "Indicative name kept on record (never the content) — inferred from the binary property if empty",
          },
        ],
      },
      {
        displayName: "Certificate ID",
        name: "certId",
        type: "string",
        required: true,
        displayOptions: {
          show: {
            resource: ["certificate"],
            operation: ["verifyCertificate", "getCertificate", "rateService"],
          },
        },
        default: "",
        placeholder: "TRV-XXXXXXXXXXXX",
        description: "Identifier of the certificate (TRV-…)",
      },
      {
        displayName: "Level",
        name: "level",
        type: "options",
        required: true,
        displayOptions: {
          show: { resource: ["certificate"], operation: ["rateService"] },
        },
        options: [
          { name: "Green — Promise Kept", value: "green" },
          { name: "Orange — Mixed", value: "orange" },
          { name: "Red — Promise Broken", value: "red" },
        ],
        default: "green",
        description: "Rating level sealed into the public registry",
      },
      {
        displayName: "Options",
        name: "options",
        type: "collection",
        placeholder: "Add Option",
        displayOptions: {
          show: { resource: ["certificate"], operation: ["rateService"] },
        },
        default: {},
        options: [
          {
            displayName: "Publish to Registry",
            name: "publish",
            type: "boolean",
            default: true,
            description:
              "Whether to make the review visible in the verifiable public registry",
          },
        ],
      },
      {
        displayName: "Limit",
        name: "limit",
        type: "number",
        typeOptions: { minValue: 1 },
        displayOptions: {
          show: { resource: ["certificate"], operation: ["listCertificates"] },
        },
        default: 50,
        description: "Max number of results to return",
      },
    ],
  };

  async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
    const items = this.getInputData();
    const returnData: INodeExecutionData[] = [];

    for (let i = 0; i < items.length; i++) {
      const operation = this.getNodeParameter("operation", i) as string;
      let output: IDataObject;

      try {
        switch (operation) {
          case "certifyHash": {
            const sha256 = (this.getNodeParameter("sha256", i) as string)
              .trim()
              .toLowerCase();
            const additional = this.getNodeParameter(
              "additionalFields",
              i,
              {},
            ) as IDataObject;
            const body: IDataObject = { sha256 };
            if ((additional.filename as string)?.trim()) {
              body.filename = (additional.filename as string).trim();
            }
            output = await restCall(this, i, {
              method: "POST",
              endpoint: "/seal/hash",
              body,
            });
            break;
          }

          case "certifyDocument": {
            const binaryPropertyName = this.getNodeParameter(
              "binaryPropertyName",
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
            const buffer = await this.helpers.getBinaryDataBuffer(
              i,
              binaryPropertyName,
            );
            const additional = this.getNodeParameter(
              "additionalFields",
              i,
              {},
            ) as IDataObject;
            let filename = ((additional.filename as string) || "").trim();
            if (!filename) filename = binaryData.fileName || "document.bin";
            output = await restCall(this, i, {
              method: "POST",
              endpoint: "/seal/document",
              body: { content_base64: buffer.toString("base64"), filename },
            });
            break;
          }

          case "verifyCertificate":
          case "getCertificate": {
            const certId = (
              this.getNodeParameter("certId", i) as string
            ).trim();
            output = await restCall(this, i, {
              method: "GET",
              endpoint: `/certificates/${encodeURIComponent(certId)}`,
            });
            break;
          }

          case "rateService": {
            const certId = (
              this.getNodeParameter("certId", i) as string
            ).trim();
            const level = this.getNodeParameter("level", i) as string;
            const rateOptions = this.getNodeParameter(
              "options",
              i,
              {},
            ) as IDataObject;
            const publish = rateOptions.publish !== false;
            output = await restCall(this, i, {
              method: "POST",
              endpoint: `/certificates/${encodeURIComponent(certId)}/rating`,
              body: { level, publish },
            });
            break;
          }

          case "creditsBalance": {
            output = await restCall(this, i, {
              method: "GET",
              endpoint: "/credits",
            });
            break;
          }

          case "listCertificates": {
            const limit = this.getNodeParameter("limit", i) as number;
            output = await restCall(this, i, {
              method: "GET",
              endpoint: "/certificates",
              qs: { limit },
            });
            break;
          }

          default:
            throw new NodeOperationError(
              this.getNode(),
              `Unknown operation: ${operation}`,
              {
                itemIndex: i,
              },
            );
        }

        returnData.push({ json: output, pairedItem: { item: i } });
      } catch (error) {
        if (this.continueOnFail()) {
          returnData.push({
            json: { error: (error as Error).message },
            pairedItem: { item: i },
          });
          continue;
        }
        throw new NodeOperationError(this.getNode(), error as Error, { itemIndex: i });
      }
    }

    return [returnData];
  }
}
