import { randomUUID } from "node:crypto";
import { Router } from "express";
import { sendValidationError } from "../../shared/http.js";
import { idempotencyKeySchema } from "../../shared/schema.js";
import type { SlateClient } from "../../slate-client.js";
import { smsImportRequestSchema } from "./schema.js";

export function createSmsRouter(slateClient: SlateClient, importUrl: string): Router {
  const router = Router();

  router.post("/sms-requests", async (req, res, next) => {
    const result = smsImportRequestSchema.safeParse(req.body);
    if (!result.success) return sendValidationError(res, "Request body is invalid.", result.error.issues);

    const idempotencyKey = req.header("Idempotency-Key");
    if ("sms" in result.data && idempotencyKey) return sendValidationError(res, "Idempotency-Key is supported only for single-SMS imports.");
    if (idempotencyKey && !idempotencyKeySchema.safeParse(idempotencyKey).success) return sendValidationError(res, "Idempotency-Key must be a UUID.");

    const isMultiple = "sms" in result.data;
    const requests = "sms" in result.data ? result.data.sms : [result.data];
    const createdAt = new Date().toISOString();
    const sms = requests.map((request) => ({ id: idempotencyKey ?? randomUUID(), createdAt, request }));
    try {
      const slateResponse = await slateClient.importSmsRequests(importUrl, sms);
      return res.status(202).json({
        success: true,
        message: isMultiple ? "SMS requests were accepted for import into Slate." : "SMS request was accepted for import into Slate.",
        ...(isMultiple ? { smsCount: sms.length, sms: sms.map(({ id, createdAt: smsCreatedAt }) => ({ smsMessageId: id, createdAt: smsCreatedAt })) } : { smsMessageId: sms[0]!.id, createdAt }),
        slateHttpStatus: slateResponse.status,
        requestId: res.locals.requestId
      });
    } catch (error) { return next(error); }
  });

  return router;
}
