# Set up this Windows PC so Claude Code, Codex and Antigravity all use the studio rules and skills in this clone.
# Safe to run again: it adds what is missing and repairs what an older or moved clone left behind.
$ErrorActionPreference = 'Stop'
$utf8 = New-Object Text.UTF8Encoding $false # No BOM: PowerShell 5.1's utf8 adds one, which hides the '@' of a first-line import.
$repo = $PSScriptRoot -replace '\\', '/'

function Add-InstructionLine($file, $line, $outdated) {
    if (-not (Test-Path (Split-Path $file))) { Write-Host "skipped $file (tool not installed)"; return }
    # Latin-1 maps every byte to one character, so the user's own text is written back unchanged whatever its encoding.
    $bytes = [Text.Encoding]::GetEncoding(28591)
    $line = $bytes.GetString($utf8.GetBytes($line))
    $text = if (Test-Path $file) { $bytes.GetString([IO.File]::ReadAllBytes($file)) } else { '' }
    if (($text -split '\r?\n') -contains $line) { Write-Host "ok      $file"; return }
    $text = $text -replace "(?m)^(?:$outdated)\r?(?:\n|\z)", ''
    if ($text -and -not $text.EndsWith("`n")) { $text += "`n" }
    [IO.File]::WriteAllBytes($file, $bytes.GetBytes("$text$line`n"))
    Write-Host "added   studio rules to $file"
}

# Claude follows an @import. Codex does not, so the other tools are told in words to read the file.
Add-InstructionLine (Join-Path $HOME '.claude\CLAUDE.md') "@$repo/CLAUDE.md" '@[^\r\n]*/brainzap-studio/CLAUDE\.md'
$rules = "Before starting any work, read ``$repo/skills/brainzap-rules/SKILL.md`` and follow it. These are the studio rules for every project."
$outdated = '@[^\r\n]*/brainzap-studio/AGENTS\.md|Before starting any work, read `[^`\r\n]*/skills/brainzap-rules/SKILL\.md`[^\r\n]*'
Add-InstructionLine (Join-Path $HOME '.codex\AGENTS.md') $rules $outdated
Add-InstructionLine (Join-Path $HOME '.gemini\AGENTS.md') $rules $outdated

# Codex reads linked folders in ~/.agents/skills. Claude does not look there; it gets the skills from the plugin or the claude.ai account.
$source = Join-Path $PSScriptRoot 'skills'
$target = Join-Path $HOME '.agents\skills'
New-Item -ItemType Directory -Force $target | Out-Null
foreach ($item in Get-ChildItem $target -Force | Where-Object { $_.LinkType -eq 'Junction' }) {
    $to = [string]@($item.Target)[0]
    if ($to -like '*\brainzap-studio\skills\*' -and -not (Test-Path $to)) {
        $item.Delete() # Deletes the link only.
        Write-Host "removed $($item.Name) (its studio skill is gone)"
    }
}
foreach ($skill in Get-ChildItem $source -Directory) {
    $link = Join-Path $target $skill.Name
    $existing = Get-Item $link -Force -ErrorAction SilentlyContinue
    if (-not $existing) {
        New-Item -ItemType Junction -Path $link -Target $skill.FullName | Out-Null
        Write-Host "added   $($skill.Name)"
    } elseif ([string]@($existing.Target)[0] -eq $skill.FullName) {
        Write-Host "ok      $($skill.Name)"
    } else {
        Write-Host "skipped $($skill.Name): $link already exists and is not a link to this clone"
    }
}

# Antigravity ignores linked skill folders, so its own list points at the skills folder instead.
$gemini = Join-Path $HOME '.gemini'
if (Test-Path $gemini) {
    $file = Join-Path $gemini 'config\skills.json'
    $list = if (Test-Path $file) { [IO.File]::ReadAllText($file, $utf8) | ConvertFrom-Json }
    if (-not $list) { $list = [pscustomobject]@{} }
    $entries = @($list.entries | Where-Object { $_ })
    if ($entries.path -contains "$repo/skills") {
        Write-Host "ok      $file"
    } else {
        $entries = @($entries | Where-Object { $_.path -notlike '*/brainzap-studio/skills' })
        $list | Add-Member -Force entries @($entries + [pscustomobject]@{ path = "$repo/skills" })
        New-Item -ItemType Directory -Force (Split-Path $file) | Out-Null
        [IO.File]::WriteAllText($file, (ConvertTo-Json $list -Depth 10) + "`n", $utf8)
        Write-Host "added   studio skills to $file"
    }
}
