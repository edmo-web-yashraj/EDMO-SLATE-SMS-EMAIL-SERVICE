import { randomUUID } from "node:crypto";
import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app.js";
import type { AppConfig } from "../src/config.js";
import { createLogger } from "../src/logger.js";
import { SlateUpstreamError, type SlateClient } from "../src/slate-client.js";

const config: AppConfig = {
  nodeEnv: "test", host: "127.0.0.1", port: 3000, logLevel: "silent", trustProxy: false,
  slate: {
    undergrad: { emailImportUrl: "https://slate.example/undergrad-email", smsImportUrl: "https://slate.example/undergrad-sms" },
    grad: { emailImportUrl: "https://slate.example/grad-email", smsImportUrl: "https://slate.example/grad-sms" },
    username: "test-user", password: "test-password-long-enough", timeoutMs: 1_000
  }, apiKey: "a-very-long-api-key-with-32-chars",
  allowedOrigins: [], rateLimit: { windowMs: 60_000, max: 1_000 }
};
const validBody = { person_email: "alex@example.edu", email_subject: "Appointment reminder", email_message_body: "Your appointment is tomorrow.", email_advisor_id: "ADV-123" };

function setup(client: SlateClient = { importEmailRequest: vi.fn().mockResolvedValue({ status: 200 }), importEmailRequests: vi.fn().mockResolvedValue({ status: 200 }), importSmsRequests: vi.fn().mockResolvedValue({ status: 200 }) }) {
  return { app: createApp(config, client, createLogger("silent")), client };
}

describe("messaging API", () => {
  it("exposes a health check", async () => {
    const { app } = setup();
    const response = await request(app).get("/health");
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ok" });
  });

  it("imports exactly the submitted fields plus server-generated ID and send time", async () => {
    const client: SlateClient = { importEmailRequest: vi.fn().mockResolvedValue({ status: 200 }), importEmailRequests: vi.fn().mockResolvedValue({ status: 200 }), importSmsRequests: vi.fn().mockResolvedValue({ status: 200 }) };
    const { app } = setup(client);
    const idempotencyKey = randomUUID();
    const response = await request(app).post("/api/undergrad/email-requests").set("X-API-Key", config.apiKey).set("Idempotency-Key", idempotencyKey).send(validBody);

    expect(response.status).toBe(202);
    expect(response.body).toMatchObject({ success: true, emailMessageId: idempotencyKey, email_advisor_id: validBody.email_advisor_id, slateHttpStatus: 200 });
    expect(response.body.emailCreatedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(client.importEmailRequest).toHaveBeenCalledWith(config.slate.undergrad.emailImportUrl, idempotencyKey, response.body.emailCreatedAt, validBody);
  });

  it("imports multiple emails from one payload", async () => {
    const client: SlateClient = { importEmailRequest: vi.fn().mockResolvedValue({ status: 200 }), importEmailRequests: vi.fn().mockResolvedValue({ status: 200 }), importSmsRequests: vi.fn().mockResolvedValue({ status: 200 }) };
    const { app } = setup(client);
    const response = await request(app).post("/api/undergrad/email-requests").set("X-API-Key", config.apiKey).send({
      emails: [validBody, { ...validBody, person_email: "sam@example.edu", email_advisor_id: "ADV-456" }]
    });

    expect(response.status).toBe(202);
    expect(response.body).toMatchObject({ success: true, emailCount: 2, slateHttpStatus: 200 });
    expect(response.body.emails).toHaveLength(2);
    expect(response.body.emails).toEqual(expect.arrayContaining([
      expect.objectContaining({ email_advisor_id: "ADV-123" }),
      expect.objectContaining({ email_advisor_id: "ADV-456" })
    ]));
    expect(client.importEmailRequests).toHaveBeenCalledWith(config.slate.undergrad.emailImportUrl, expect.arrayContaining([
      expect.objectContaining({ request: validBody }),
      expect.objectContaining({ request: expect.objectContaining({ person_email: "sam@example.edu" }) })
    ]));
  });

  it("rejects client-supplied server-generated fields", async () => {
    const { app } = setup();
    const response = await request(app).post("/api/undergrad/email-requests").set("X-API-Key", config.apiKey).send({
      ...validBody,
      sent_at: "2026-08-18T10:15:30.000Z",
      email_message_id: "443c8063-c122-4588-bbc7-60b15e101eb3"
    });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("rejects old and invalid fields", async () => {
    const { app } = setup();
    const response = await request(app).post("/api/undergrad/email-requests").set("X-API-Key", config.apiKey).send({ ...validBody, sendTo: "+12025550123" });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("rejects invalid recipient email", async () => {
    const { app } = setup();
    const response = await request(app).post("/api/undergrad/email-requests").set("X-API-Key", config.apiKey).send({ ...validBody, person_email: "not-an-email" });
    expect(response.status).toBe(400);
    expect(response.body.error.details[0].field).toBe("person_email");
  });

  it("maps upstream failures to a sanitized 502", async () => {
    const { app } = setup({ importEmailRequest: vi.fn().mockRejectedValue(new SlateUpstreamError("secret", 500)), importEmailRequests: vi.fn().mockResolvedValue({ status: 200 }), importSmsRequests: vi.fn().mockResolvedValue({ status: 200 }) });
    const response = await request(app).post("/api/undergrad/email-requests").set("X-API-Key", config.apiKey).send(validBody);
    expect(response.status).toBe(502);
    expect(response.body.error.code).toBe("SLATE_UPSTREAM_ERROR");
  });

  it("imports multiple SMS messages from one payload", async () => {
    const client: SlateClient = { importEmailRequest: vi.fn().mockResolvedValue({ status: 200 }), importEmailRequests: vi.fn().mockResolvedValue({ status: 200 }), importSmsRequests: vi.fn().mockResolvedValue({ status: 200 }) };
    const { app } = setup(client);
    const response = await request(app).post("/api/undergrad/sms-requests").set("X-API-Key", config.apiKey).send({
      sms: [
        { sms_person_phone: "+15551234567", sms_message_body: "Your appointment is tomorrow.", sms_advisor_id: "ADV-123" },
        { sms_person_phone: "+15557654321", sms_message_body: "Welcome to our service.", sms_advisor_id: "ADV-456" }
      ]
    });

    expect(response.status).toBe(202);
    expect(response.body).toMatchObject({ success: true, smsCount: 2, slateHttpStatus: 200 });
    expect(response.body.sms).toHaveLength(2);
    expect(client.importSmsRequests).toHaveBeenCalledWith(config.slate.undergrad.smsImportUrl, expect.arrayContaining([
      expect.objectContaining({ request: expect.objectContaining({ sms_person_phone: "+15551234567" }) }),
      expect.objectContaining({ request: expect.objectContaining({ sms_person_phone: "+15557654321" }) })
    ]));
  });

  it("routes graduate SMS requests to the graduate source format", async () => {
    const client: SlateClient = { importEmailRequest: vi.fn().mockResolvedValue({ status: 200 }), importEmailRequests: vi.fn().mockResolvedValue({ status: 200 }), importSmsRequests: vi.fn().mockResolvedValue({ status: 200 }) };
    const { app } = setup(client);
    const response = await request(app).post("/api/grad/sms-requests").set("X-API-Key", config.apiKey).send({
      sms_person_phone: "+15551234567", sms_message_body: "Reminder", sms_advisor_id: "ADV-123"
    });

    expect(response.status).toBe(202);
    expect(client.importSmsRequests).toHaveBeenCalledWith(config.slate.grad.smsImportUrl, expect.any(Array));
  });

  it("rejects API requests without an API key", async () => {
    const { app } = setup();
    const response = await request(app).post("/api/undergrad/email-requests").send(validBody);
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHORIZED");
  });
});
