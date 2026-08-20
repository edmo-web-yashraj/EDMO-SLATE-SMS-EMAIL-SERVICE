import { randomUUID } from "node:crypto";
import { Router } from "express";
import { idempotencyKeySchema } from "../../shared/schema.js";
import { sendValidationError } from "../../shared/http.js";
import type { SlateClient } from "../../slate-client.js";
import { emailImportRequestSchema } from "./schema.js";

export function createEmailRouter(slateClient: SlateClient, importUrl: string): Router {
  const router = Router();

  router.post("/email-requests", async (req, res, next) => {
    const result = emailImportRequestSchema.safeParse(req.body);
    if (!result.success) return sendValidationError(res, "Request body is invalid.", result.error.issues);

    const idempotencyKey = req.header("Idempotency-Key");
    if ("emails" in result.data) {
      if (idempotencyKey) return sendValidationError(res, "Idempotency-Key is supported only for single-email imports.");
      const createdAt = new Date().toISOString();
      const emails = result.data.emails.map((request) => ({ id: randomUUID(), createdAt, request }));
      try {
        const slateResponse = await slateClient.importEmailRequests(importUrl, emails);
        return res.status(202).json({
          success: true,
          message: "Email requests were accepted for import into Slate.",
          emailCount: emails.length,
          emails: emails.map(({ id, createdAt: emailCreatedAt, request }) => ({
            emailMessageId: id,
            emailCreatedAt,
            email_advisor_id: request.email_advisor_id
          })),
          slateHttpStatus: slateResponse.status,
          requestId: res.locals.requestId
        });
      } catch (error) { return next(error); }
    }

    if (idempotencyKey && !idempotencyKeySchema.safeParse(idempotencyKey).success) {
      return sendValidationError(res, "Idempotency-Key must be a UUID.");
    }
    const emailMessageId = idempotencyKey ?? randomUUID();
    const createdAt = new Date().toISOString();
    try {
      const slateResponse = await slateClient.importEmailRequest(importUrl, emailMessageId, createdAt, result.data);
      return res.status(202).json({
        success: true,
        message: "Email request was accepted for import into Slate.",
        emailMessageId,
        emailCreatedAt: createdAt,
        email_advisor_id: result.data.email_advisor_id,
        slateHttpStatus: slateResponse.status,
        requestId: res.locals.requestId
      });
    } catch (error) { return next(error); }
  });

  return router;
}
