# Slate email and SMS request service

This service accepts Undergraduate and Graduate email and SMS requests and imports each one into its matching Slate source format. A `202 Accepted` response confirms that Slate accepted the import; it does not independently confirm delivery.

## Project structure

```text
src/services/email/  # Email request schema and route
src/services/sms/    # SMS request schema and route
src/shared/          # Shared HTTP validation and schemas
src/slate-client.ts  # Shared authenticated Slate transport
```

## Slate Source Format

Configure the format definition exactly as follows:

```xml
<layout type="json" node="/emails">
  <f s="person_email" id="person_email" />
  <f s="email_subject" id="email_subject" />
  <f s="email_message_body" id="email_message_body" />
  <f s="email_advisor_id" id="advisor_id" />
  <f s="email_created_at" id="created_at" />
  <f s="email_message_id" id="email_message_id" />
</layout>
```

Slate receives six source fields, but this API accepts only the four client-controlled fields. The service always generates `email_created_at` (current UTC ISO-8601 timestamp) and `email_message_id` (UUID). To safely retry a request, pass a UUID in the optional `Idempotency-Key` header; that UUID becomes the generated message ID.

## Run

```bash
npm install
cp .env.example .env
npm run dev
```

Seven environment values are required in `.env`: `UNDERGRAD_EMAIL_SOURCE_FORMAT_URL`, `UNDERGRAD_SMS_SOURCE_FORMAT_URL`, `GRAD_EMAIL_SOURCE_FORMAT_URL`, `GRAD_SMS_SOURCE_FORMAT_URL`, `SLATE_SERVICE_USERNAME`, `SLATE_SERVICE_PASSWORD`, and `API_KEY`. The four URL names are uppercase and contain the matching Slate Source Format Web Service URLs from `general.md`. Host, port, CORS, rate limits, cookies, and timeouts use defaults unless you need to override them.

All `/api` requests must include `X-API-Key: <your API_KEY>`. Requests without a valid key receive `401 UNAUTHORIZED`.

| Environment variable | Slate destination |
| --- | --- |
| `UNDERGRAD_EMAIL_SOURCE_FORMAT_URL` | Undergraduate email (`/emails`) |
| `UNDERGRAD_SMS_SOURCE_FORMAT_URL` | Undergraduate SMS (`/sms`) |
| `GRAD_EMAIL_SOURCE_FORMAT_URL` | Graduate email (`/emails`) |
| `GRAD_SMS_SOURCE_FORMAT_URL` | Graduate SMS (`/sms`) |

## API authentication

Set these values in your shell before using the examples:

```bash
API_BASE_URL="https://api.yourdomain.com"
API_KEY="your-secret-api-key"
```

Every request requires these headers:

```text
Content-Type: application/json
X-API-Key: <your API_KEY>
```

Optional for one-record requests only: `Idempotency-Key: <UUID>`. Do not send it with an `emails` or `sms` array.

## Email API

| Program | Endpoint |
| --- | --- |
| Undergraduate | `POST /api/undergrad/email-requests` |
| Graduate | `POST /api/grad/email-requests` |

Both endpoints accept the same payload; their path selects the Slate source format.

```bash
curl --request POST "$API_BASE_URL/api/undergrad/email-requests" \
  --header "Content-Type: application/json" \
  --header "X-API-Key: $API_KEY" \
  --data '{
    "person_email": "alex@example.edu",
    "email_subject": "Appointment reminder",
    "email_message_body": "Your appointment is tomorrow.",
    "email_advisor_id": "ADV-123"
  }'
```

Slate receives:

```json
{
  "emails": [{
    "person_email": "alex@example.edu",
    "email_subject": "Appointment reminder",
    "email_message_body": "Your appointment is tomorrow.",
    "email_advisor_id": "ADV-123",
    "email_created_at": "2026-08-18T10:15:30.000Z",
    "email_message_id": "generated UUID"
  }]
}
```

### Endpoint reference

`POST /api/undergrad/email-requests` or `POST /api/grad/email-requests`

Required headers: `Content-Type: application/json` and `X-API-Key: <your API_KEY>`. Optional: `Idempotency-Key: <UUID>`. Reuse the same idempotency key only when retrying the same submission.

| JSON field | Required | Notes |
| --- | --- | --- |
| `person_email` | Yes | Valid recipient email address |
| `email_subject` | Yes | 1–300 characters |
| `email_message_body` | Yes | 1–50,000 characters |
| `email_advisor_id` | Yes | 1–200 characters |

The service generates these values and forwards them to Slate:

| Generated field | Value |
| --- | --- |
| `email_created_at` | Current UTC ISO-8601 date/time |
| `email_message_id` | A UUID, or the `Idempotency-Key` value when one is supplied |

### Success response — `202 Accepted`

```json
{
  "success": true,
  "message": "Email request was accepted for import into Slate.",
  "emailMessageId": "443c8063-c122-4588-bbc7-60b15e101eb3",
  "emailCreatedAt": "2026-08-18T10:15:30.000Z",
  "email_advisor_id": "ADV-123",
  "slateHttpStatus": 200,
  "requestId": "d3f5c9d1-9e2b-4b99-b9cd-23f72095e832"
}
```

### Error responses

| Status | Error code | Meaning |
| --- | --- | --- |
| `400` | `VALIDATION_ERROR` | Invalid JSON, missing/invalid field, invalid idempotency key, or an extra field (including `email_created_at` and `email_message_id`) |
| `401` | `UNAUTHORIZED` | Missing or invalid `X-API-Key` header |
| `403` | `ORIGIN_NOT_ALLOWED` | Request origin is not permitted by CORS configuration |
| `429` | `RATE_LIMITED` | Too many API requests in the configured time window |
| `502` | `SLATE_UPSTREAM_ERROR` | Slate could not be reached or rejected the import |
| `500` | `INTERNAL_ERROR` | Unexpected server error |

### Multiple emails in one request

Either email endpoint also imports multiple emails in one request. Send an `emails` array containing 1–100 records. Each record uses the same four required fields as the single-email endpoint. The service generates a unique message ID and UTC timestamp for every record, then sends the full array to that program's Slate source format in one import request.

```bash
curl --request POST "$API_BASE_URL/api/undergrad/email-requests" \
  --header "Content-Type: application/json" \
  --header "X-API-Key: $API_KEY" \
  --data '{
    "emails": [
      {
        "person_email": "alex@example.edu",
        "email_subject": "Appointment reminder",
        "email_message_body": "Your appointment is tomorrow.",
        "email_advisor_id": "ADV-123"
      },
      {
        "person_email": "sam@example.edu",
        "email_subject": "Welcome",
        "email_message_body": "Welcome to our service.",
        "email_advisor_id": "ADV-456"
      }
    ]
  }'
```

Successful multi-email imports return `202 Accepted` with an `emailCount` and an `emails` array containing the generated `emailMessageId` and `emailCreatedAt` for each submitted record. Do not send `Idempotency-Key` with an `emails` array: each record receives a new server-generated ID.

## SMS API

### Slate SMS Source Format

```xml
<layout type="json" node="/sms">
  <f s="sms_person_phone" id="person_phone" />
  <f s="sms_message_body" id="sms_message_body" />
  <f s="sms_advisor_id" id="advisor_id" />
  <f s="sms_created_at" id="created_at" />
  <f s="sms_message_id" id="sms_message_id" />
</layout>
```

### Endpoints

| Program | Endpoint |
| --- | --- |
| Undergraduate | `POST /api/undergrad/sms-requests` |
| Graduate | `POST /api/grad/sms-requests` |

Both endpoints accept the same payload; their path selects the Slate source format.

For one SMS, send these fields:

| JSON field | Required | Notes |
| --- | --- | --- |
| `sms_person_phone` | Yes | International phone number, e.g. `+15551234567` |
| `sms_message_body` | Yes | 1–1,600 characters |
| `sms_advisor_id` | Yes | 1–200 characters |

`sms_created_at` and `sms_message_id` are generated by the service and must not be included in the request.

```bash
curl --request POST "$API_BASE_URL/api/undergrad/sms-requests" \
  --header "Content-Type: application/json" \
  --header "X-API-Key: $API_KEY" \
  --data '{
    "sms_person_phone": "+15551234567",
    "sms_message_body": "Your appointment is tomorrow.",
    "sms_advisor_id": "ADV-123"
  }'
```

For multiple SMS messages in one request, use an `sms` array (1–100 records):

```bash
curl --request POST "$API_BASE_URL/api/undergrad/sms-requests" \
  --header "Content-Type: application/json" \
  --header "X-API-Key: $API_KEY" \
  --data '{
    "sms": [
      {
        "sms_person_phone": "+15551234567",
        "sms_message_body": "Your appointment is tomorrow.",
        "sms_advisor_id": "ADV-123"
      },
      {
        "sms_person_phone": "+15557654321",
        "sms_message_body": "Welcome to our service.",
        "sms_advisor_id": "ADV-456"
      }
    ]
  }'
```

For a single SMS, the optional `Idempotency-Key` UUID header can be used for a safe retry. Do not use that header when sending an `sms` array.

### SMS success response — `202 Accepted`

```json
{
  "success": true,
  "message": "SMS request was accepted for import into Slate.",
  "smsMessageId": "443c8063-c122-4588-bbc7-60b15e101eb3",
  "createdAt": "2026-08-18T10:15:30.000Z",
  "slateHttpStatus": 200,
  "requestId": "d3f5c9d1-9e2b-4b99-b9cd-23f72095e832"
}
```

The error response table in the Email API section applies to both endpoints.

## Health check

This endpoint is public and does not require an API key:

```bash
curl --request GET "$API_BASE_URL/health"
```

```json
{ "status": "ok" }
```

## Nginx deployment

Ready-to-copy Nginx and systemd service templates are in [`deploy/`](deploy/README.md). They expose only HTTPS API traffic through Nginx while Node listens privately on `127.0.0.1:3000`.
