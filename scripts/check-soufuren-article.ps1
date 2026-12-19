$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$articleDir = Join-Path $root 'articles\soufuren-kyoto-shichijo-omiya'
$article = Join-Path $articleDir 'index.html'
$html = Get-Content -LiteralPath $article -Raw -Encoding utf8

$jsonBlock = [regex]::Match($html, '<script type="application/ld\+json">(.*?)</script>', 'Singleline')
if (-not $jsonBlock.Success) { Write-Error 'JSON-LD block is missing.' }
$null = $jsonBlock.Groups[1].Value | ConvertFrom-Json

[xml](Get-Content -LiteralPath (Join-Path $root 'sitemap.xml') -Raw -Encoding utf8) | Out-Null
foreach ($name in @('soufuren-storefront.jpg','soufuren-menu.jpg','soufuren-counter-kitchen.jpg','soufuren-cooking-philosophy.jpg','soufuren-noodles-on-griddle.jpg','soufuren-noodles-browning.jpg','soufuren-yakisoba-finishing.jpg','soufuren-takeout-yakisoba.jpg')) {
  if (-not (Test-Path -LiteralPath (Join-Path $articleDir $name))) { Write-Error "Missing media: $name" }
  if ($html -notmatch [regex]::Escape($name)) { Write-Error "Unreferenced media: $name" }
}
$player = 'https://www.youtube-nocookie.com/embed/QdRX3qfftmY'
if (-not $html.Contains(('src="' + $player + '?')) -or -not $html.Contains("frame-src 'self' $player;")) {
  Write-Error 'Missing YouTube player or CSP permission for the cooking video.'
}
if (-not $html.Contains('href="https://youtube.com/shorts/QdRX3qfftmY"') -or $html.Contains('soufuren-yakisoba-cooking.mp4')) {
  Write-Error 'Check the cooking video fallback link and remove local MP4 references.'
}
if (($html | Select-String -Pattern '/assets/js/contact-feedback.js' -AllMatches).Matches.Count -ne 1) { Write-Error 'Contact loader must occur once.' }
if ($html -match 'noindex') { Write-Error 'Article must be indexable.' }
Write-Output 'Soufuren article structure and media verified.'
