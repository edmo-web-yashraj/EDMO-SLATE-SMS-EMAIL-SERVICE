import { afterEach, describe, expect, it, vi } from "vitest";
import { createLogger } from "../src/logger.js";
import { HttpSlateClient } from "../src/slate-client.js";

const options = { username: "service-user", password: "service-password", timeoutMs: 1_000 };
const emailImportUrl = "https://example.technolutions.net/manage/service/import?cmd=load&format=email";
const smsImportUrl = "https://example.technolutions.net/manage/service/import?cmd=load&format=sms";
afterEach(() => vi.unstubAllGlobals());

describe("HttpSlateClient", () => {
  it("sends exactly the /emails source-format fields", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const client = new HttpSlateClient(options, createLogger("silent"));
    await client.importEmailRequest(emailImportUrl, "443c8063-c122-4588-bbc7-60b15e101eb3", "2026-08-17T10:15:30.000Z", {
      person_email: "alex@example.edu", email_subject: "Appointment reminder", email_message_body: "Your appointment is tomorrow.", email_advisor_id: "ADV-123"
    });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(emailImportUrl);
    expect(JSON.parse(init.body as string)).toEqual({ emails: [{
      person_email: "alex@example.edu", email_subject: "Appointment reminder", email_message_body: "Your appointment is tomorrow.", email_advisor_id: "ADV-123", email_created_at: "2026-08-17T10:15:30.000Z", email_message_id: "443c8063-c122-4588-bbc7-60b15e101eb3"
    }] });
  });

  it("adds only the configured Slate cookie names", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const client = new HttpSlateClient({ ...options, cookies: { uidManage: "manage", node: "node", hash: "hash" } }, createLogger("silent"));
    await client.importEmailRequest(emailImportUrl, "443c8063-c122-4588-bbc7-60b15e101eb3", "2026-08-18T10:15:30.000Z", {
      person_email: "alex@example.edu", email_subject: "Subject", email_message_body: "Body", email_advisor_id: "ADV-123"
    });
    expect(fetchMock.mock.calls[0]?.[1].headers).toMatchObject({ Cookie: "_uid_manage=manage; _node=node; _hash=hash" });
  });

  it("sends SMS records to the configured SMS import URL", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const client = new HttpSlateClient(options, createLogger("silent"));
    await client.importSmsRequests(smsImportUrl, [{ id: "443c8063-c122-4588-bbc7-60b15e101eb3", createdAt: "2026-08-18T10:15:30.000Z", request: { sms_person_phone: "+15551234567", sms_message_body: "Reminder", sms_advisor_id: "ADV-123" } }]);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(smsImportUrl);
    expect(JSON.parse(init.body as string)).toEqual({ sms: [{ sms_person_phone: "+15551234567", sms_message_body: "Reminder", sms_advisor_id: "ADV-123", sms_created_at: "2026-08-18T10:15:30.000Z", sms_message_id: "443c8063-c122-4588-bbc7-60b15e101eb3" }] });
  });
});
