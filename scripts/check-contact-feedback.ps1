$ErrorActionPreference = 'Stop'

$siteRoot = Split-Path $PSScriptRoot -Parent
$articlePages = Get-ChildItem -Path (Join-Path $siteRoot 'articles') -Recurse -Filter index.html
$missing = @()

foreach ($page in $articlePages) {
    $html = Get-Content -LiteralPath $page.FullName -Raw -Encoding utf8
    $hasDirectLoader = $html -match '/assets/js/contact-feedback\.js'
    $hasSharedLoader = $html -match '/assets/js/site\.js'
    $standardLoader = [regex]::Match($html, '<script\b[^>]*\bsrc="/(assets/images/articles/[a-z0-9-]+/contact-feedback-ees-standard\.js)(?:\?[^"]*)?"')
    $hasStandardLoader = $standardLoader.Success -and
        (Test-Path -LiteralPath (Join-Path $siteRoot $standardLoader.Groups[1].Value) -PathType Leaf)
    if ($html -match '<aside\b[^>]*class="contact-(?:box|note)"' -or $html -match '<p><strong>問い合わせ:</strong>') {
        Write-Error "Duplicate legacy contact notice must not accompany the shared form: $($page.FullName)"
    }

    if (-not ($hasDirectLoader -or $hasSharedLoader -or $hasStandardLoader)) {
        $missing += $page.FullName
    }
}

if ($missing.Count -gt 0) {
    Write-Error ("Article pages missing the shared contact form loader:`n" + ($missing -join "`n"))
}

Write-Output ("Contact form loader verified: {0} article pages" -f $articlePages.Count)
