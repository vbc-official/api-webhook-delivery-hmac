import fs from "node:fs";
import path from "node:path";

export interface SkillInputSpec {
  field: string;
  detail: string;
}

export interface WorkflowStepSpec {
  stepTitle: string;
  actions: string[];
}

export interface SkillSpecification {
  id: string;
  slug: string;
  title: string;
  description: string;
  category: string;
  language: string;
  inputsRequired: SkillInputSpec[];
  workflowSteps: WorkflowStepSpec[];
  rules: string[];
  pitfalls: string[];
  checklist: string[];
}

export interface ValidationSummary {
  slug: string;
  ready: boolean;
  readinessPercent: number;
  presentFields: string[];
  missingFields: string[];
}

export const SKILL_SPEC: SkillSpecification = {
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
};

export function createInputTemplate(): Record<string, string> {
  const template: Record<string, string> = {};
  for (const item of SKILL_SPEC.inputsRequired) {
    template[item.field] = "";
  }
  return template;
}

export function validateSkillInput(payload: Record<string, unknown>): ValidationSummary {
  const presentFields: string[] = [];
  const missingFields: string[] = [];
  for (const item of SKILL_SPEC.inputsRequired) {
    const raw = payload[item.field];
    const hasValue = raw !== undefined && raw !== null && String(raw).trim().length > 0;
    if (hasValue) presentFields.push(item.field);
    else missingFields.push(item.field);
  }
  const total = SKILL_SPEC.inputsRequired.length;
  const readinessPercent = total > 0 ? Math.round((presentFields.length / total) * 1000) / 10 : 100;
  return { slug: SKILL_SPEC.slug, ready: missingFields.length === 0, readinessPercent, presentFields, missingFields };
}

export function buildDetailedAuditReport(payload: Record<string, unknown>): string {
  const summary = validateSkillInput(payload);
  const lines: string[] = [
    `# Audit Report: [${SKILL_SPEC.id}] ${SKILL_SPEC.title}`,
    `- Ready: ${summary.ready}`,
    `- Readiness: ${summary.readinessPercent}%`,
    `- Missing: ${summary.missingFields.join(", ") || "None"}`,
    "",
    "## Workflow Steps",
  ];
  SKILL_SPEC.workflowSteps.forEach((step, idx) => {
    lines.push(`${idx + 1}. **${step.stepTitle}**`);
    step.actions.forEach((a) => lines.push(`   - ${a}`));
  });
  lines.push("", "## Guardrails");
  SKILL_SPEC.rules.forEach((r) => lines.push(`- ${r}`));
  return lines.join("\n");
}

function runCli(): void {
  const args = process.argv.slice(2);
  if (args.includes("--checklist")) {
    console.log(SKILL_SPEC.checklist.map((item, idx) => `${idx + 1}. [ ] ${item}`).join("\n"));
    return;
  }
  const tplIdx = args.indexOf("--template");
  if (tplIdx !== -1 && args[tplIdx + 1]) {
    const outPath = path.resolve(args[tplIdx + 1]);
    fs.writeFileSync(outPath, JSON.stringify(createInputTemplate(), null, 2) + "\n", "utf8");
    console.log("Wrote template:", outPath);
    return;
  }
  const valIdx = args.indexOf("--validate");
  if (valIdx !== -1 && args[valIdx + 1]) {
    const parsed = JSON.parse(fs.readFileSync(path.resolve(args[valIdx + 1]), "utf8")) as Record<string, unknown>;
    const result = validateSkillInput(parsed);
    console.log(JSON.stringify(result, null, 2));
    if (!result.ready) process.exitCode = 2;
    return;
  }
  console.log(JSON.stringify({
    id: SKILL_SPEC.id,
    slug: SKILL_SPEC.slug,
    title: SKILL_SPEC.title,
    category: SKILL_SPEC.category,
    inputs: SKILL_SPEC.inputsRequired.map((x) => x.field),
  }, null, 2));
}

if (process.argv[1] && process.argv[1].endsWith("skill_runner.ts")) {
  runCli();
}
