import type { Response } from "express";
import type { z } from "zod";

export function sendValidationError(res: Response, message: string, issues?: z.core.$ZodIssue[]): Response {
  return res.status(400).json({
    success: false,
    error: {
      code: "VALIDATION_ERROR",
      message,
      ...(issues ? { details: issues.map((issue) => ({ field: issue.path.join("."), message: issue.message })) } : {})
    },
    requestId: res.locals.requestId
  });
}
