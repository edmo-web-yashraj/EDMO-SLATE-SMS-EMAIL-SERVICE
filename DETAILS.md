# Email source format notes

The service imports one or more rows to the Slate JSON node `/emails`. Map the six source fields as follows:

| Source field | Purpose |
| --- | --- |
| `person_email` | Recipient email address |
| `email_subject` | Email subject |
| `email_message_body` | Email content |
| `email_advisor_id` | Advisor identifier |
| `email_created_at` | UTC ISO-8601 date/time generated at submission |
| `email_message_id` | UUID generated per submission; use it as the source-format match key |

The API accepts either one email object using `person_email`, `email_subject`, `email_message_body`, and `email_advisor_id`, or an `emails` array of those same records. The server controls `email_created_at` and `email_message_id`, so clients cannot overwrite them.

For a safe retry of a single email, provide the same UUID in the `Idempotency-Key` header. Slate then receives the same `email_message_id`; configure that field as the source-format matching key if retries should update the existing record.
