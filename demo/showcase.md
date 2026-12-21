---
id: RFC-014
title: Payment Webhook Pipeline
owner: platform-team
status: approved
version: 1.1
---

# Payment Webhook Pipeline

This specification defines how incoming payment webhooks are validated, queued, and processed by the billing service.

## 1. Overview

Webhook events arrive over HTTPS and must be acknowledged within **2 seconds** to prevent duplicate retries from the payment provider.

## 2. Processing Flow

```mermaid
flowchart LR
    P[Provider] --> G[API Gateway]
    G --> V{Valid HMAC?}
    V -- Yes --> Q[Event Queue]
    V -- No --> R[401 Reject]
    Q --> W[Worker]
    W --> DB[(Database)]
```

## 3. Event Matrix

| Event | Retry Policy | Status |
| --- | --- | --- |
| `payment.succeeded` | Exponential backoff (5 retries) | approved |
| `payment.failed` | 3 retries | active |
| `refund.created` | Exponential backoff (5 retries) | new |

## 4. Signature Verification

```ts
export function verifySignature(payload: string, header: string): boolean {
  const expected = computeHmac(payload);
  return timingSafeEqual(expected, header);
}
```

## 5. Rollout Checklist

- [x] Define webhook payload schema
- [x] Add dead-letter queue for failed events
- [ ] Enable signature verification in staging
- [ ] Add Datadog latency alert for webhook ACK
