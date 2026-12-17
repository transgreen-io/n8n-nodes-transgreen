import {
  IAuthenticateGeneric,
  ICredentialTestRequest,
  ICredentialType,
  INodeProperties,
} from "n8n-workflow";

export class TransGreenApi implements ICredentialType {
  name = "transGreenApi";
  displayName = "TransGreen API";
  documentationUrl = "https://transgreen.io/v1";
  icon = "file:../nodes/TransGreen/tg-feather.svg" as const;
  properties: INodeProperties[] = [
    {
      displayName: "API Key",
      name: "apiKey",
      type: "string",
      typeOptions: { password: true },
      default: "",
      required: true,
      description:
        "TransGreen MCP key (tgk_…) — self-service from the TransGreen mini-app, API section",
    },
  ];

  authenticate: IAuthenticateGeneric = {
    type: "generic",
    properties: {
      headers: {
        "X-API-Key": "={{$credentials.apiKey}}",
      },
    },
  };

  test: ICredentialTestRequest = {
    request: {
      method: "GET",
      baseURL: "https://transgreen.io",
      url: "/v1/credits",
    },
  };
}
