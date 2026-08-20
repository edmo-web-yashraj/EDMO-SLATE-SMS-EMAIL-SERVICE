import type { Logger } from "./logger.js";
import type { EmailRequest } from "./services/email/schema.js";
import type { SmsRequest } from "./services/sms/schema.js";

export interface SlateImportPayload {
  emails: Array<{
    person_email: string;
    email_subject: string;
    email_message_body: string;
    email_advisor_id: string;
    email_created_at: string;
    email_message_id: string;
  }>;
}

export interface SlateSmsImportPayload {
  sms: Array<{
    sms_person_phone: string;
    sms_message_body: string;
    sms_advisor_id: string;
    sms_created_at: string;
    sms_message_id: string;
  }>;
}

export interface SlateClient {
  importEmailRequest(importUrl: string, id: string, createdAt: string, request: EmailRequest): Promise<{ status: number }>;
  importEmailRequests(importUrl: string, requests: Array<{ id: string; createdAt: string; request: EmailRequest }>): Promise<{ status: number }>;
  importSmsRequests(importUrl: string, requests: Array<{ id: string; createdAt: string; request: SmsRequest }>): Promise<{ status: number }>;
}

export class SlateUpstreamError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
    this.name = "SlateUpstreamError";
  }
}

interface SlateClientOptions {
  username: string;
  password: string;
  timeoutMs: number;
  cookies?: {
    uidManage?: string;
    node?: string;
    hash?: string;
  };
}

export class HttpSlateClient implements SlateClient {
  private readonly authorization: string;
  private readonly cookieHeader: string | undefined;

  constructor(private readonly options: SlateClientOptions, private readonly logger: Logger) {
    this.authorization = `Basic ${Buffer.from(`${options.username}:${options.password}`, "utf8").toString("base64")}`;
    const cookies = [
      options.cookies?.uidManage && `_uid_manage=${options.cookies.uidManage}`,
      options.cookies?.node && `_node=${options.cookies.node}`,
      options.cookies?.hash && `_hash=${options.cookies.hash}`
    ].filter(Boolean);
    this.cookieHeader = cookies.length > 0 ? cookies.join("; ") : undefined;
  }

  async importEmailRequest(importUrl: string, id: string, createdAt: string, request: EmailRequest): Promise<{ status: number }> {
    return this.importEmailRequests(importUrl, [{ id, createdAt, request }]);
  }

  async importEmailRequests(importUrl: string, requests: Array<{ id: string; createdAt: string; request: EmailRequest }>): Promise<{ status: number }> {
    const payload: SlateImportPayload = {
      emails: requests.map(({ id, createdAt, request }) => ({
        person_email: request.person_email,
        email_subject: request.email_subject,
        email_message_body: request.email_message_body,
        email_advisor_id: request.email_advisor_id,
        email_created_at: createdAt,
        email_message_id: id
      }))
    };
    const response = await this.request(importUrl, {
      method: "POST",
      headers: {
        Authorization: this.authorization,
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(this.cookieHeader ? { Cookie: this.cookieHeader } : {})
      },
      body: JSON.stringify(payload)
    });
    return { status: response.status };
  }

  async importSmsRequests(importUrl: string, requests: Array<{ id: string; createdAt: string; request: SmsRequest }>): Promise<{ status: number }> {
    const payload: SlateSmsImportPayload = {
      sms: requests.map(({ id, createdAt, request }) => ({
        sms_person_phone: request.sms_person_phone,
        sms_message_body: request.sms_message_body,
        sms_advisor_id: request.sms_advisor_id,
        sms_created_at: createdAt,
        sms_message_id: id
      }))
    };
    const response = await this.request(importUrl, {
      method: "POST",
      headers: {
        Authorization: this.authorization,
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(this.cookieHeader ? { Cookie: this.cookieHeader } : {})
      },
      body: JSON.stringify(payload)
    });
    return { status: response.status };
  }

  private async request(url: string, init: RequestInit): Promise<Response> {
    let response: Response;
    try {
      response = await fetch(url, { ...init, signal: AbortSignal.timeout(this.options.timeoutMs) });
    } catch (error) {
      const isTimeout = error instanceof DOMException && error.name === "TimeoutError";
      this.logger.error({ operation: "import", error: error instanceof Error ? error.message : String(error) }, isTimeout ? "Slate request timed out" : "Slate request failed");
      throw new SlateUpstreamError(isTimeout ? "Slate request timed out." : "Could not reach Slate.");
    }
    if (!response.ok) {
      const responseText = (await response.text()).slice(0, 2_000);
      this.logger.error({ operation: "import", upstreamStatus: response.status, upstreamResponse: responseText }, "Slate rejected the request");
      throw new SlateUpstreamError("Slate rejected the request.", response.status);
    }
    return response;
  }
}
