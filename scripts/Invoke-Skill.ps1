<#
.SYNOPSIS
PowerShell runner for standalone skill repository api-webhook-delivery-hmac.
#>
[CmdletBinding()]
param(
    [ValidateSet('Info', 'Checklist', 'Template', 'Validate', 'InstallLocal')]
    [string]$Mode = 'Info',
    [string]$Path = '',
    [string]$TargetDir = '.agents/skills/api-webhook-delivery-hmac'
)

$ErrorActionPreference = 'Stop'
$SkillId = '032'
$SkillSlug = 'api-webhook-delivery-hmac'
$RepoUrl = 'https://github.com/vbc-official/api-webhook-delivery-hmac.git'

$RequiredInputs = @(
    @{ Field = 'Event Catalog'; Detail = 'Event types, versioned JSON schemas, and unique event IDs (evt_...).' },
    @{ Field = 'Signing Spec'; Detail = 'Header format (for example, X-Webhook-Signature: t=...,v1=...) and secret rotation support.' },
    @{ Field = 'Retry Schedule'; Detail = 'Max attempts, exponential backoff curve with jitter, and dead-letter/endpoint-disable thresholds.' },
    @{ Field = 'Security Policy'; Detail = 'HTTPS-only enforcement, DNS rebinding/SSRF blocklist, and per-endpoint concurrency limits.' }
)
$Checklist = @(
    'Webhook endpoint & delivery-attempt persistence schema.',
    'Worker pipeline with SSRF-safe HTTP client, strict timeouts, and no-redirect policy.',
    'HMAC-SHA256 signing utility supporting dual-secret rotation.',
    'Retry schedule, delivery logs, and consumer verification snippet.'
)

switch ($Mode) {
    'Info' {
        [PSCustomObject]@{
            Id = $SkillId
            Slug = $SkillSlug
            Title = 'Outbound Webhook Delivery, HMAC Signing, and Exponential Backoff'
            Category = 'Backend & API Architecture'
            RequiredInputs = $RequiredInputs.Count
            ChecklistItems = $Checklist.Count
            CloneCommand = "git clone $RepoUrl $TargetDir"
        } | Format-List
    }
    'Checklist' {
        for ($i = 0; $i -lt $Checklist.Count; $i++) {
            Write-Output ("{0}. [ ] {1}" -f ($i + 1), $Checklist[$i])
        }
    }
    'Template' {
        $outPath = if ($Path) { $Path } else { "$SkillSlug-input.json" }
        $tpl = [ordered]@{}
        foreach ($item in $RequiredInputs) { $tpl[$item.Field] = '' }
        $tpl | ConvertTo-Json -Depth 4 | Set-Content -Path $outPath -Encoding UTF8
        Write-Output "Created template at $outPath"
    }
    'Validate' {
        if (-not $Path -or -not (Test-Path $Path)) { throw "Provide an existing JSON file via -Path." }
        $payload = Get-Content -Path $Path -Raw -Encoding UTF8 | ConvertFrom-Json
        $missing = @()
        $present = @()
        foreach ($item in $RequiredInputs) {
            $f = $item.Field
            $val = $payload.$f
            if ($null -eq $val -or [string]::IsNullOrWhiteSpace([string]$val)) { $missing += $f } else { $present += $f }
        }
        [PSCustomObject]@{ Skill = $SkillSlug; Ready = ($missing.Count -eq 0); Present = $present; Missing = $missing } | ConvertTo-Json -Depth 4
        if ($missing.Count -gt 0) { exit 2 }
    }
    'InstallLocal' {
        git clone $RepoUrl $TargetDir
    }
}
