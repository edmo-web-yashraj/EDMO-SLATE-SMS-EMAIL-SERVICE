# API testing with cURL

Set your API key once in the terminal. Do not commit it to this file or source control.

```bash
API_KEY="rK7mP2xQ9vL4sN8aD1fG6hJ3wY5cB0eZ"
BASE_URL="https://6d89-2401-4900-57c9-b9a2-2808-daa7-c492-6357.ngrok-free.app"
```

## Single email

```bash
curl --request POST "$BASE_URL/api/email-requests" \
  --header "Content-Type: application/json" \
  --header "X-API-Key: $API_KEY" \
  --data '{
    "person_email": "yashraj.chouhan@goedmo.com",
    "email_subject": "Test Email Import",
    "email_message_body": "This is a test email import.",
    "email_advisor_id": "ADVISOR-456"
  }'
```

## Multiple emails

```bash
curl --request POST "$BASE_URL/api/email-requests" \
  --header "Content-Type: application/json" \
  --header "X-API-Key: $API_KEY" \
  --data '{
    "emails": [
      {
        "person_email": "yashraj.chouhan@goedmo.com",
        "email_subject": "Test Email One",
        "email_message_body": "First test email.",
        "email_advisor_id": "ADVISOR-456"
      },
      {
        "person_email": "second@example.edu",
        "email_subject": "Test Email Two",
        "email_message_body": "Second test email.",
        "email_advisor_id": "ADVISOR-456"
      }
    ]
  }'
```

## Single SMS

```bash
curl --request POST "$BASE_URL/api/sms-requests" \
  --header "Content-Type: application/json" \
  --header "X-API-Key: $API_KEY" \
  --data '{
    "sms_person_phone": "+15551234567",
    "sms_message_body": "This is a test SMS import.",
    "sms_advisor_id": "ADVISOR-456"
  }'
```

## Multiple SMS messages

```bash
curl --request POST "$BASE_URL/api/sms-requests" \
  --header "Content-Type: application/json" \
  --header "X-API-Key: $API_KEY" \
  --data '{
    "sms": [
      {
        "sms_person_phone": "+15551234567",
        "sms_message_body": "First test SMS.",
        "sms_advisor_id": "ADVISOR-456"
      },
      {
        "sms_person_phone": "+15557654321",
        "sms_message_body": "Second test SMS.",
        "sms_advisor_id": "ADVISOR-456"
      }
    ]
  }'
```
