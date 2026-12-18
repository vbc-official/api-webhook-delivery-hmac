#!/usr/bin/env python3
"""Python runner and input validator for api-webhook-delivery-hmac."""

import argparse
import json
import sys
from pathlib import Path
from typing import Any, Dict, List

SKILL_SPEC: Dict[str, Any] = json.loads(r"""{
  "id": "032",
  "slug": "api-webhook-delivery-hmac",
  "title": "Outbound Webhook Delivery, HMAC Signing, and Exponential Backoff",
  "description": "Builds reliable outbound webhook delivery systems with HMAC-SHA256 payload signing, replay-protection timestamps, SSRF validation, circuit breaking, and exponential backoff retries.",
  "category": "Backend & API Architecture",
  "language": "en",
  "nd30Compliant": false,
  "inputsRequired": [
    {
      "field": "Event Catalog",
      "detail": "Event types, versioned JSON schemas, and unique event IDs (evt_...)."
    },
    {
      "field": "Signing Spec",
      "detail": "Header format (for example, X-Webhook-Signature: t=...,v1=...) and secret rotation support."
    },
    {
      "field": "Retry Schedule",
      "detail": "Max attempts, exponential backoff curve with jitter, and dead-letter/endpoint-disable thresholds."
    },
    {
      "field": "Security Policy",
      "detail": "HTTPS-only enforcement, DNS rebinding/SSRF blocklist, and per-endpoint concurrency limits."
    }
  ],
  "workflowSteps": [
    {
      "stepTitle": "Design Event Envelope and Endpoint Registry",
      "actions": [
        "Standardize event payloads with id, type, api_version, created_at, and data fields.",
        "Store webhook endpoints with subscribed event filters, encrypted signing secrets (supporting dual active secrets during rotation), and status (active/disabled)."
      ]
    },
    {
      "stepTitle": "Implement HMAC-SHA256 Signing and Verification Docs",
      "actions": [
        "Compute signature = HMAC_SHA256(secret, `${timestamp}.${rawBody}`) and send both timestamp and signature in headers.",
        "Document constant-time comparison and 5-minute timestamp tolerance for consumers."
      ]
    },
    {
      "stepTitle": "Harden Outbound HTTP Client Against SSRF & Timeouts",
      "actions": [
        "Resolve DNS at request time and block private/reserved CIDRs (10.0.0.0/8, 127.0.0.0/8, 169.254.0.0/16, ::1) before opening sockets.",
        "Enforce strict timeouts (for example, 3s connect, 10s total request) and disable automatic HTTP redirects."
      ]
    },
    {
      "stepTitle": "Execute Retries with Exponential Backoff and Jitter",
      "actions": [
        "Treat 2xx responses as delivered; retry 408, 429, 5xx, and network timeouts using exponential backoff + full jitter.",
        "Log every delivery attempt (status code, latency, truncated response snippet) for customer debugging."
      ]
    },
    {
      "stepTitle": "Implement Endpoint Circuit Breaking & Auto-Disable",
      "actions": [
        "Disable endpoints after sustained consecutive failures (for example, 100% failure over 72 hours) and notify the tenant owner.",
        "Provide a manual replay/redeliver endpoint for recovering missed events."
      ]
    }
  ],
  "rules": [
    "Backoff formula: delay = min(max_delay, base_delay * 2^attempt) * random(0.5, 1.0).",
    "Signing input MUST use raw UTF-8 body bytes exactly as transmitted, never re-serialized JSON.",
    "Every webhook event must carry a unique id so consumers can deduplicate at-least-once deliveries."
  ],
  "pitfalls": [
    "Allowing customers to register http://169.254.169.254/latest/meta-data/ as a webhook URL, exposing cloud IAM credentials via SSRF.",
    "Firing webhook HTTP calls synchronously inside user-facing API transactions, causing timeouts when a customer endpoint is slow.",
    "Using non-constant-time string equality (===) when verifying HMAC signatures in SDKs or docs."
  ],
  "checklist": [
    "Webhook endpoint & delivery-attempt persistence schema.",
    "Worker pipeline with SSRF-safe HTTP client, strict timeouts, and no-redirect policy.",
    "HMAC-SHA256 signing utility supporting dual-secret rotation.",
    "Retry schedule, delivery logs, and consumer verification snippet."
  ]
}""")


def build_template() -> Dict[str, str]:
    """Create starter JSON keyed by every required field."""
    return {item["field"]: "" for item in SKILL_SPEC["inputsRequired"]}


def validate_payload(payload: Dict[str, Any]) -> Dict[str, Any]:
    """Validate input JSON against required fields."""
    missing: List[str] = []
    present: List[str] = []
    for item in SKILL_SPEC["inputsRequired"]:
        field = item["field"]
        val = payload.get(field)
        if val is None or (isinstance(val, str) and not val.strip()):
            missing.append(field)
        else:
            present.append(field)
    total = len(SKILL_SPEC["inputsRequired"])
    score = round((len(present) / total) * 100, 1) if total else 100.0
    return {
        "skill": SKILL_SPEC["slug"],
        "ready": len(missing) == 0,
        "readinessPercent": score,
        "presentFields": present,
        "missingFields": missing,
    }


def render_runbook(payload: Dict[str, Any]) -> str:
    """Render structured Markdown runbook from supplied inputs."""
    lines = [
        f"# Runbook: [{SKILL_SPEC['id']}] {SKILL_SPEC['title']}",
        f"- Category: {SKILL_SPEC['category']}",
        "",
        "## Provided Inputs",
    ]
    for item in SKILL_SPEC["inputsRequired"]:
        field = item["field"]
        lines.append(f"- **{field}**: {payload.get(field, '<missing>')}")
    lines.append("")
    lines.append("## Workflow Steps")
    for idx, step in enumerate(SKILL_SPEC["workflowSteps"], start=1):
        lines.append(f"{idx}. **{step['stepTitle']}**")
        for act in step["actions"]:
            lines.append(f"   - {act}")
    lines.append("")
    lines.append("## Checklist")
    for chk in SKILL_SPEC["checklist"]:
        lines.append(f"- [ ] {chk}")
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(description=f"Runner for {SKILL_SPEC['slug']}")
    parser.add_argument("--info", action="store_true")
    parser.add_argument("--checklist", action="store_true")
    parser.add_argument("--template", metavar="FILE")
    parser.add_argument("--validate", metavar="FILE")
    parser.add_argument("--runbook", metavar="FILE")
    args = parser.parse_args()

    if args.template:
        out_path = Path(args.template)
        out_path.write_text(json.dumps(build_template(), indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        print(f"Wrote starter input template to {out_path}")
        return 0
    if args.validate:
        data = json.loads(Path(args.validate).read_text(encoding="utf-8"))
        report = validate_payload(data)
        print(json.dumps(report, indent=2, ensure_ascii=False))
        return 0 if report["ready"] else 2
    if args.runbook:
        data = json.loads(Path(args.runbook).read_text(encoding="utf-8"))
        print(render_runbook(data))
        return 0
    if args.checklist:
        for idx, chk in enumerate(SKILL_SPEC["checklist"], start=1):
            print(f"{idx}. [ ] {chk}")
        return 0

    print(json.dumps({
        "id": SKILL_SPEC["id"],
        "slug": SKILL_SPEC["slug"],
        "title": SKILL_SPEC["title"],
        "category": SKILL_SPEC["category"],
        "requiredInputCount": len(SKILL_SPEC["inputsRequired"]),
        "workflowStepCount": len(SKILL_SPEC["workflowSteps"]),
    }, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
