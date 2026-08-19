import { z } from "zod";

export const smsRequestSchema = z.object({
  sms_person_phone: z.string().trim().regex(/^\+?[1-9]\d{6,14}$/, "Must be a valid phone number in international format."),
  sms_message_body: z.string().trim().min(1).max(1_600),
  sms_advisor_id: z.string().trim().min(1).max(200)
}).strict();

export const multipleSmsRequestSchema = z.object({
  sms: z.array(smsRequestSchema).min(1).max(100)
}).strict();

export const smsImportRequestSchema = z.union([smsRequestSchema, multipleSmsRequestSchema]);
export type SmsRequest = z.infer<typeof smsRequestSchema>;
