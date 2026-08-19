import { timingSafeEqual } from "node:crypto";
import type { NextFunction, Request, Response } from "express";

export function requireApiKey(expectedKey: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const providedKey = req.header("X-API-Key");
    const isAuthorized = typeof providedKey === "string"
      && providedKey.length === expectedKey.length
      && timingSafeEqual(Buffer.from(providedKey), Buffer.from(expectedKey));

    if (!isAuthorized) {
      res.status(401).json({
        success: false,
        error: { code: "UNAUTHORIZED", message: "A valid X-API-Key header is required." },
        requestId: res.locals.requestId
      });
      return;
    }
    next();
  };
}
