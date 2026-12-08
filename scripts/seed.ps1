# Prompts for your Atlassian email + API token (token input is hidden), then seeds the demo story.
# Optional second account (plays the previous owner): pass -Teammate to be prompted for it too.
param([string]$Site = 'tireibo2007.atlassian.net', [switch]$Teammate)
$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')
function Read-Secret($prompt) {
  $s = Read-Host $prompt -AsSecureString
  [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s))
}
$env:JIRA_SITE = $Site
$env:JIRA_EMAIL = Read-Host 'Atlassian email'
$env:JIRA_TOKEN = Read-Secret 'API token (hidden)'
if ($Teammate) {
  $env:JIRA_EMAIL_2 = Read-Host 'Teammate email'
  $env:JIRA_TOKEN_2 = Read-Secret 'Teammate API token (hidden)'
}
try { node scripts/seed.mjs } finally { Remove-Item Env:JIRA_TOKEN, Env:JIRA_TOKEN_2 -ErrorAction SilentlyContinue }
