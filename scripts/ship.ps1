# One-shot: register, deploy and install Baton, then seed the demo story.
# Run after `npx forge login`:  .\scripts\ship.ps1 -Site yoursite.atlassian.net
# Prompts for Forge's terms on first register: read and accept them yourself.
param([Parameter(Mandatory)][string]$Site)
$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')

if ((Get-Content manifest.yml -Raw) -match '00000000-0000-0000-0000-000000000000') {
  npx forge register Baton
}
npx forge deploy --non-interactive -e development
npx forge install --non-interactive --confirm-scopes -e development -s $Site -p Jira
Write-Host "Installed. To seed the demo story, set JIRA_EMAIL and JIRA_TOKEN in this shell, then: `$env:JIRA_SITE='$Site'; node scripts/seed.mjs"
