# Outbound Webhook Delivery, HMAC Signing, and Exponential Backoff (Gửi Outbound Webhook, Ký HMAC và Exponential Backoff)

> **Category / Danh mục:** Backend & API Architecture | **Repository:** `vbc-official/api-webhook-delivery-hmac` | **License:** MIT

- **EN:** Builds reliable outbound webhook delivery systems with HMAC-SHA256 payload signing, replay-protection timestamps, SSRF validation, circuit breaking, and exponential backoff retries.
- **VI:** **Gửi Outbound Webhook, Ký HMAC và Exponential Backoff** - Xây dựng hệ thống gửi webhook tin cậy với chữ ký HMAC-SHA256, timestamp chống phát lại, kiểm tra SSRF, circuit breaker và thử lại theo exponential backoff.

---

## 1. Overview & Core Capabilities / Tổng quan & Chức năng

This bilingual SEO skill equips AI agents and practitioners with a complete, repeatable execution workflow for **Outbound Webhook Delivery, HMAC Signing, and Exponential Backoff** (**Gửi Outbound Webhook, Ký HMAC và Exponential Backoff**):
1. **Input Schema Enforcement / Kiểm tra đầu vào:** Validates 4 required input fields before execution begins.
2. **Structured 5-Step Workflow / Quy trình 5 bước chuẩn:** Guides execution from discovery and standards checks through final deliverable generation.
3. **Guardrails & Quality Gate / Kiểm soát chất lượng:** Enforces domain rules, highlights common failure modes, and provides a 4-item verification checklist.

## 2. When to Use & Sample Prompts / Khi nào sử dụng & Câu lệnh mẫu

- Sending asynchronous event notifications (payment.succeeded, invoice.paid, job.completed) to customer-configured HTTP endpoints.
- Replacing fragile synchronous HTTP callbacks inside API request handlers with durable, observable delivery pipelines.
- Hardening webhook dispatchers against slow customer servers and SSRF attacks.

**Sample Prompts (EN / VI):**
- *"Use `api-webhook-delivery-hmac` to execute Outbound Webhook Delivery, HMAC Signing, and Exponential Backoff for my current project."*
- *"Áp dụng skill `api-webhook-delivery-hmac` (Gửi Outbound Webhook, Ký HMAC và Exponential Backoff) cho dự án hiện tại và xuất checklist nghiệm thu."*
- *"Generate the required input template and verification checklist for Outbound Webhook Delivery, HMAC Signing, and Exponential Backoff."*

## 3. Core Principles & Standards / Nguyên tắc & Tiêu chuẩn

- Decouple event generation from HTTP delivery: persist events and enqueue delivery jobs asynchronously.
- Cryptographic authenticity: sign the exact raw payload bytes + timestamp using HMAC-SHA256 so consumers can verify integrity and freshness.
- Defensive outbound networking: validate target URLs against private/loopback IP ranges (SSRF protection) and enforce strict connect/read timeouts.

## 4. Required Inputs / Dữ liệu đầu vào

| Input Field | Requirement & Format |
| :--- | :--- |
| **Event Catalog** | Event types, versioned JSON schemas, and unique event IDs (evt_...). |
| **Signing Spec** | Header format (for example, X-Webhook-Signature: t=...,v1=...) and secret rotation support. |
| **Retry Schedule** | Max attempts, exponential backoff curve with jitter, and dead-letter/endpoint-disable thresholds. |
| **Security Policy** | HTTPS-only enforcement, DNS rebinding/SSRF blocklist, and per-endpoint concurrency limits. |

**Sample JSON Payload (`input.json`):**
```json
{
  "Event Catalog": "<Event types, versioned JSON schemas, and unique >",
  "Signing Spec": "<Header format (for example, X-Webhook-Signature:>",
  "Retry Schedule": "<Max attempts, exponential backoff curve with jit>",
  "Security Policy": "<HTTPS-only enforcement, DNS rebinding/SSRF block>"
}
```

## 5. Step-by-Step Workflow / Quy trình thực hiện từng bước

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

## 6. Rules, Formulas & Guardrails / Quy tắc & Định mức kiểm soát

- Backoff formula: delay = min(max_delay, base_delay * 2^attempt) * random(0.5, 1.0).
- Signing input MUST use raw UTF-8 body bytes exactly as transmitted, never re-serialized JSON.
- Every webhook event must carry a unique id so consumers can deduplicate at-least-once deliveries.

## 7. Common Pitfalls & Verification Checklist / Lỗi thường gặp & Checklist nghiệm thu

### Common Pitfalls to Avoid
- [!] Allowing customers to register http://169.254.169.254/latest/meta-data/ as a webhook URL, exposing cloud IAM credentials via SSRF.
- [!] Firing webhook HTTP calls synchronously inside user-facing API transactions, causing timeouts when a customer endpoint is slow.
- [!] Using non-constant-time string equality (===) when verifying HMAC signatures in SDKs or docs.

### Verification Checklist
- [ ] Webhook endpoint & delivery-attempt persistence schema.
- [ ] Worker pipeline with SSRF-safe HTTP client, strict timeouts, and no-redirect policy.
- [ ] HMAC-SHA256 signing utility supporting dual-secret rotation.
- [ ] Retry schedule, delivery logs, and consumer verification snippet.

## 8. Installation & Repository Layout / Hướng dẫn Cài đặt & Cấu trúc Kho

### Quick Install / Cài đặt nhanh
```bash
git clone https://github.com/vbc-official/api-webhook-delivery-hmac.git
```

- **Antigravity Plugin:** Copy this repository into `%USERPROFILE%\.gemini\config\plugins\api-webhook-delivery-hmac` (Windows) or `~/.gemini/config/plugins/api-webhook-delivery-hmac` (macOS/Linux).
- **Standalone Skill (Antigravity / Claude Code / Codex / Cursor / Gemini CLI):** Copy `skills/api-webhook-delivery-hmac/` into `.agents/skills/api-webhook-delivery-hmac` or `.claude/skills/api-webhook-delivery-hmac`.

### Repository Layout / Cấu trúc tệp
```text
api-webhook-delivery-hmac/
├── SKILL.md                              # Bilingual EN/VI agent instruction specification
├── skills/api-webhook-delivery-hmac/SKILL.md         # Plugin-compatible skill path
├── plugin.json                           # Antigravity plugin manifest
├── README.md                             # Bilingual EN/VI user & SEO guide
└── assets/icon.svg
```

## License / Giấy phép

MIT License - Copyright (c) 2026 Vietnam Enterprise Community Development Co., Ltd. (VBC).
