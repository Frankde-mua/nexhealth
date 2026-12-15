# v0.9.12.2 — Email & SMS Notification Integration

Baseline v0.9.12.1. Disabled by default. SendGrid email and Twilio SMS adapters use HTTPS and environment credentials. No patient data, links or financial amounts in messages. Only explicitly approved provider contacts receive current-stage reminders created on or after the configured cutoff. Use a future cutoff before enabling to avoid historical delivery. Obtain recipient consent and verify ownership of each address/number.

Configuration (example only):

```
RENEWAL_EXTERNAL_ENABLED=false
RENEWAL_EXTERNAL_SINCE=2026-12-16T00:00:00Z
RENEWAL_CONTACTS_JSON={"provider-uuid":{"email":"test@example.com","sms":"+27821234567"}}
SENDGRID_API_KEY=
RENEWAL_EMAIL_FROM=
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_FROM=
```

Use actual provider UUIDs from administrator records, not licence numbers. Omit unwanted channels. Configure verified senders and trial recipient restrictions with the respective services. Keep credentials out of Git. Enable only after testing. The monitor processes at most ten attempts per pass, starting on the first minute tick. Reservation is persisted before sending, outside the network request. No automatic retries: failed, uncertain and interrupted attempting records require operator review. Accepted means API acceptance, not confirmed delivery. No delivery webhooks or contact management UI. No new database tables. No automatic emails/SMS to patients. Existing in-app notices continue regardless of configuration.

126/126 backend tests passed, including two mocked transport/reservation tests. Frontend build blocked by missing React dependencies; live provider, browser and database testing outstanding. No external messages sent during testing.
