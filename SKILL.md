---
name: api-webhook-delivery-hmac
description: >-
  Use when: Sending asynchronous event notifications (payment.succeeded, invoice.paid, job.completed) to customer-configured HTTP endpoints. Builds reliable outbound webhook delivery systems with HMAC-SHA256 payload signing, replay-protection timestamps, SSRF validation, circuit breaking, and exponential backoff retries. Produces: Webhook endpoint & delivery-attempt persistence schema. | Kích hoạt khi cần: Gửi Outbound Webhook, Ký HMAC và Exponential Backoff - Xây dựng hệ thống gửi webhook tin cậy với chữ ký HMAC-SHA256, timestamp chống phát lại, kiểm tra SSRF, circuit breaker và thử lại theo exponential backoff..
---

# Outbound Webhook Delivery, HMAC Signing, and Exponential Backoff (Gửi Outbound Webhook, Ký HMAC và Exponential Backoff)

> **Language Rule / Quy tắc ngôn ngữ:** Respond in the user's language (English or Vietnamese) or bilingually when requested.
> **Category / Danh mục:** Backend & API Architecture | **Repository:** `vbc-official/api-webhook-delivery-hmac`
> **VI Summary:** Xây dựng hệ thống gửi webhook tin cậy với chữ ký HMAC-SHA256, timestamp chống phát lại, kiểm tra SSRF, circuit breaker và thử lại theo exponential backoff.

## 1. When to Use / Khi nào kích hoạt
- Sending asynchronous event notifications (payment.succeeded, invoice.paid, job.completed) to customer-configured HTTP endpoints.
- Replacing fragile synchronous HTTP callbacks inside API request handlers with durable, observable delivery pipelines.
- Hardening webhook dispatchers against slow customer servers and SSRF attacks.

## 2. Core Principles & Standards / Nguyên tắc & Tiêu chuẩn
- Decouple event generation from HTTP delivery: persist events and enqueue delivery jobs asynchronously.
- Cryptographic authenticity: sign the exact raw payload bytes + timestamp using HMAC-SHA256 so consumers can verify integrity and freshness.
- Defensive outbound networking: validate target URLs against private/loopback IP ranges (SSRF protection) and enforce strict connect/read timeouts.

## 3. Required Inputs / Dữ liệu đầu vào
| Input Field | Requirement & Format |
| :--- | :--- |
| **Event Catalog** | Event types, versioned JSON schemas, and unique event IDs (evt_...). |
| **Signing Spec** | Header format (for example, X-Webhook-Signature: t=...,v1=...) and secret rotation support. |
| **Retry Schedule** | Max attempts, exponential backoff curve with jitter, and dead-letter/endpoint-disable thresholds. |
| **Security Policy** | HTTPS-only enforcement, DNS rebinding/SSRF blocklist, and per-endpoint concurrency limits. |

## 4. Step-by-Step Workflow / Quy trình thực hiện
### Step 1: Design Event Envelope and Endpoint Registry
  - Standardize event payloads with id, type, api_version, created_at, and data fields.
  - Store webhook endpoints with subscribed event filters, encrypted signing secrets (supporting dual active secrets during rotation), and status (active/disabled).

### Step 2: Implement HMAC-SHA256 Signing and Verification Docs
  - Compute signature = HMAC_SHA256(secret, `${timestamp}.${rawBody}`) and send both timestamp and signature in headers.
  - Document constant-time comparison and 5-minute timestamp tolerance for consumers.

### Step 3: Harden Outbound HTTP Client Against SSRF & Timeouts
  - Resolve DNS at request time and block private/reserved CIDRs (10.0.0.0/8, 127.0.0.0/8, 169.254.0.0/16, ::1) before opening sockets.
  - Enforce strict timeouts (for example, 3s connect, 10s total request) and disable automatic HTTP redirects.

### Step 4: Execute Retries with Exponential Backoff and Jitter
  - Treat 2xx responses as delivered; retry 408, 429, 5xx, and network timeouts using exponential backoff + full jitter.
  - Log every delivery attempt (status code, latency, truncated response snippet) for customer debugging.

### Step 5: Implement Endpoint Circuit Breaking & Auto-Disable
  - Disable endpoints after sustained consecutive failures (for example, 100% failure over 72 hours) and notify the tenant owner.
  - Provide a manual replay/redeliver endpoint for recovering missed events.

## 5. Rules, Formulas & Guardrails / Quy tắc kiểm soát
- Backoff formula: delay = min(max_delay, base_delay * 2^attempt) * random(0.5, 1.0).
- Signing input MUST use raw UTF-8 body bytes exactly as transmitted, never re-serialized JSON.
- Every webhook event must carry a unique id so consumers can deduplicate at-least-once deliveries.

## 6. Common Pitfalls & Verification Checklist / Lỗi thường gặp & Checklist nghiệm thu
### Common Pitfalls to Avoid
- [!] Allowing customers to register http://169.254.169.254/latest/meta-data/ as a webhook URL, exposing cloud IAM credentials via SSRF.
- [!] Firing webhook HTTP calls synchronously inside user-facing API transactions, causing timeouts when a customer endpoint is slow.
- [!] Using non-constant-time string equality (===) when verifying HMAC signatures in SDKs or docs.

### Verification Checklist
- [ ] Webhook endpoint & delivery-attempt persistence schema.
- [ ] Worker pipeline with SSRF-safe HTTP client, strict timeouts, and no-redirect policy.
- [ ] HMAC-SHA256 signing utility supporting dual-secret rotation.
- [ ] Retry schedule, delivery logs, and consumer verification snippet.
