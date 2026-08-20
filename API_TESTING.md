# API testing with cURL

Start the service with `npm run dev`, then set the local base URL and your API key. Do not commit real keys to this file.

```bash
BASE_URL="http://localhost:3000"
API_KEY="replace-with-your-api-key"
```

All requests require `Content-Type: application/json` and `X-API-Key`. A successful import returns `202 Accepted`.

## Undergraduate email

### Single request

```bash
curl --request POST "$BASE_URL/api/undergrad/email-requests" \
  --header "Content-Type: application/json" \
  --header "X-API-Key: $API_KEY" \
  --data '{
    "person_email": "yashraj.chouhan@goedmo.com",
    "email_subject": "Undergraduate test email",
    "email_message_body": "This is an Undergraduate email import test.",
    "email_advisor_id": "ADVISOR-456"
  }'
```

### Batch request

```bash
curl --request POST "$BASE_URL/api/undergrad/email-requests" \
  --header "Content-Type: application/json" \
  --header "X-API-Key: $API_KEY" \
  --data '{
    "emails": [
      {
        "person_email": "yashraj.chouhan@goedmo.com",
        "email_subject": "Undergraduate test email one",
        "email_message_body": "First Undergraduate email import test.",
        "email_advisor_id": "ADVISOR-456"
      },
      {
        "person_email": "second@example.edu",
        "email_subject": "Undergraduate test email two",
        "email_message_body": "Second Undergraduate email import test.",
        "email_advisor_id": "ADVISOR-456"
      }
    ]
  }'
```

## Undergraduate SMS

### Single request

```bash
curl --request POST "$BASE_URL/api/undergrad/sms-requests" \
  --header "Content-Type: application/json" \
  --header "X-API-Key: $API_KEY" \
  --data '{
    "sms_person_phone": "+919131211880",
    "sms_message_body": "This is an Undergraduate SMS import test.",
    "sms_advisor_id": "ADVISOR-456"
  }'
```

### Batch request

```bash
curl --request POST "$BASE_URL/api/undergrad/sms-requests" \
  --header "Content-Type: application/json" \
  --header "X-API-Key: $API_KEY" \
  --data '{
    "sms": [
      {
        "sms_person_phone": "+919131211880",
        "sms_message_body": "First Undergraduate SMS import test.",
        "sms_advisor_id": "ADVISOR-456"
      },
      {
        "sms_person_phone": "+919131211880",
        "sms_message_body": "Second Undergraduate SMS import test.",
        "sms_advisor_id": "ADVISOR-456"
      }
    ]
  }'
```

## Graduate email

### Single request

```bash
curl --request POST "$BASE_URL/api/grad/email-requests" \
  --header "Content-Type: application/json" \
  --header "X-API-Key: $API_KEY" \
  --data '{
    "person_email": "yashraj.chouhan@goedmo.com",
    "email_subject": "Graduate test email",
    "email_message_body": "This is a Graduate email import test.",
    "email_advisor_id": "ADVISOR-456"
  }'
```

### Batch request

```bash
curl --request POST "$BASE_URL/api/grad/email-requests" \
  --header "Content-Type: application/json" \
  --header "X-API-Key: $API_KEY" \
  --data '{
    "emails": [
      {
        "person_email": "yashraj.chouhan@goedmo.com",
        "email_subject": "Graduate test email one",
        "email_message_body": "First Graduate email import test.",
        "email_advisor_id": "ADVISOR-456"
      },
      {
        "person_email": "second@example.edu",
        "email_subject": "Graduate test email two",
        "email_message_body": "Second Graduate email import test.",
        "email_advisor_id": "ADVISOR-456"
      }
    ]
  }'
```

## Graduate SMS

### Single request

```bash
curl --request POST "$BASE_URL/api/grad/sms-requests" \
  --header "Content-Type: application/json" \
  --header "X-API-Key: $API_KEY" \
  --data '{
    "sms_person_phone": "+919131211880",
    "sms_message_body": "This is a Graduate SMS import test.",
    "sms_advisor_id": "ADVISOR-456"
  }'
```

### Batch request

```bash
curl --request POST "$BASE_URL/api/grad/sms-requests" \
  --header "Content-Type: application/json" \
  --header "X-API-Key: $API_KEY" \
  --data '{
    "sms": [
      {
        "sms_person_phone": "+919131211880",
        "sms_message_body": "First Graduate SMS import test.",
        "sms_advisor_id": "ADVISOR-456"
      },
      {
        "sms_person_phone": "+919131211880",
        "sms_message_body": "Second Graduate SMS import test.",
        "sms_advisor_id": "ADVISOR-456"
      }
    ]
  }'
```

For safe retries of a single request, add `--header "Idempotency-Key: <UUID>"`. Do not include that header for batch requests.
