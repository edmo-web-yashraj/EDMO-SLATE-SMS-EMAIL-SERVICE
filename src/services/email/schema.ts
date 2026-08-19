import { z } from "zod";

export const emailRequestSchema = z.object({
  person_email: z.email("Must be a valid email address.").max(320),
  email_subject: z.string().trim().min(1).max(300),
  email_message_body: z.string().trim().min(1).max(50_000),
  email_advisor_id: z.string().trim().min(1).max(200)
}).strict();

export const multipleEmailRequestSchema = z.object({
  emails: z.array(emailRequestSchema).min(1).max(100)
}).strict();

export const emailImportRequestSchema = z.union([emailRequestSchema, multipleEmailRequestSchema]);
export type EmailRequest = z.infer<typeof emailRequestSchema>;
