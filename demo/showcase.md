---
id: RFC-014
title: Payment Webhook Pipeline
owner: platform-team
status: draft
version: 1.0
---

# Payment Webhook Pipeline

This specification defines how incoming payment webhooks are validated, queued, and processed by the billing service.

## 1. Overview

Webhook events arrive over HTTPS and must be acknowledged within **3 seconds** to prevent duplicate retries from the payment provider.

## 2. Processing Flow

```mermaid
flowchart LR
    P[Provider] --> G[API Gateway]
    G --> W[Worker]
    W --> DB[(Database)]
```

## 3. Event Matrix

| Event | Retry Policy | Status |
| --- | --- | --- |
| `payment.succeeded` | 3 retries | draft |
| `payment.failed` | 3 retries | active |

## 4. Signature Verification

```ts
export function verifySignature(payload: string, header: string): boolean {
  const expected = computeHmac(payload);
  return expected === header;
}
```

## 5. Rollout Checklist

- [x] Define webhook payload schema
- [ ] Add dead-letter queue for failed events
- [ ] Enable signature verification in staging
