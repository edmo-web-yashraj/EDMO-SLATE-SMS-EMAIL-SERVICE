import { describe, expect, it } from "vitest";
import { loadConfig } from "../src/config.js";

const validEnvironment = {
  NODE_ENV: "production",
  SLATE_EMAIL_IMPORT_URL: "https://example.technolutions.net/manage/service/import?cmd=load&format=email",
  SLATE_SMS_IMPORT_URL: "https://example.technolutions.net/manage/service/import?cmd=load&format=sms",
  SLATE_SERVICE_USERNAME: "service-user",
  SLATE_SERVICE_PASSWORD: "a-very-long-password",
  API_KEY: "a-very-long-api-key-with-32-chars"
};

describe("environment configuration", () => {
  it("loads defaults and required secrets", () => {
    const config = loadConfig(validEnvironment);

    expect(config.port).toBe(3000);
    expect(config.slate.timeoutMs).toBe(30_000);
    expect(config.allowedOrigins).toEqual([]);
  });

  it("fails at startup when required configuration is absent", () => {
    expect(() => loadConfig({ NODE_ENV: "production" })).toThrow(
      "Invalid environment configuration"
    );
  });

  it("requires HTTPS for Slate endpoints in production", () => {
    expect(() =>
      loadConfig({ ...validEnvironment, SLATE_EMAIL_IMPORT_URL: "http://example.test/import" })
    ).toThrow("SLATE_EMAIL_IMPORT_URL must use HTTPS");
  });
});
