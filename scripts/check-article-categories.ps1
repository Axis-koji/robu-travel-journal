$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$html = Get-Content -LiteralPath (Join-Path $root 'index.html') -Raw -Encoding utf8
if ($html -match 'const pages = ') {
    # Independent URL/ID/category registrations stay outside the browser payload.
    $registry = Get-Content -Raw -Encoding utf8 -LiteralPath (Join-Path $PSScriptRoot 'home-categories.json') | ConvertFrom-Json -AsHashtable
    $pages = ([regex]::Match($html,'(?m)^\s*const pages = (\{.*\});').Groups[1].Value | ConvertFrom-Json -AsHashtable)
    $first = ([regex]::Match($html,'(?m)^\s*const first = (\[.*\]);').Groups[1].Value | ConvertFrom-Json -AsHashtable -NoEnumerate)
    $groups = @('all','gourmet','vehicles','travel','hotel','selection','ai','devices','home','science','sound','books')
    if (!$registry.Count -or (Compare-Object $groups @($pages.Keys) -CaseSensitive)) { throw 'Invalid home page groups' }
    $keys = @{}
    foreach ($url in $registry.Keys) {
        $entry = $registry[$url]
        if (!$entry.key -or $keys.ContainsKey($entry.key) -or $entry.groups -isnot [array]) { throw "Invalid registration: $url" }
        $keys[$entry.key] = $true
        foreach ($tag in $entry.groups) {
            if ($tag -ceq 'all' -or $tag -cnotin $groups) { throw "Unknown category: $tag" }
        }
    }
    $catalogue = [ordered]@{}
    foreach ($group in $groups) {
        $page = $pages[$group]
        $expected = if ($group -eq 'all') { $registry.Count } else { @($registry.Keys | Where-Object { $group -cin $registry[$_].groups }).Count }
        if ($page.total -ne $expected -or $page.files.Count -ne [math]::Ceiling($expected/24)) { throw "Count mismatch: $group" }
        $seen = @{}
        $lastDate = '9999-12-31'
        for ($i=0; $i -lt $page.files.Count; $i++) {
            $file = $page.files[$i]
            if ($group -eq 'all' -and $i -eq 0) {
                if ($null -ne $file) { throw 'First page must be inline' }
                $batch = $first
            } else {
                if ($file -cnotmatch '^/assets/home/[a-f0-9]{16}\.json$') { throw "Invalid path: $file" }
                $path = Join-Path $root $file.TrimStart('/')
                if ((Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash.Substring(0,16) -ne [IO.Path]::GetFileNameWithoutExtension($file)) { throw "Content mismatch: $file" }
                $batch = Get-Content -LiteralPath $path -Encoding utf8 -Raw | ConvertFrom-Json -AsHashtable -NoEnumerate
            }
            if ($batch -isnot [array] -or $batch.Count -ne [math]::Min(24,[int]($expected-24*$i))) { throw "Invalid batch: $group/$i" }
            foreach ($card in $batch) {
                $url = $card.url
                $entry = $registry[$url]
                $key = if ($card.id) { $card.id } else { $card.date }
                if (!$entry -or $key -cne $entry.key -or $entry.category -cne $card.category -or $seen.ContainsKey($url) -or $card.date -gt $lastDate) { throw "Invalid article: $group $url" }
                $lastDate = $card.date
                $seen[$url] = $true
                if ($group -eq 'all') {
                    if ($card.image -cnotmatch '^/assets/home/[0-9a-f]{16}\.webp$' -or !(Test-Path -LiteralPath (Join-Path $root $card.image.TrimStart('/')) -PathType Leaf)) { throw "Missing thumbnail: $url" }
                    $catalogue[$url] = ($card | ConvertTo-Json -Depth 10 -Compress)
                } elseif ($group -cnotin $entry.groups -or $catalogue[$url] -cne ($card | ConvertTo-Json -Depth 10 -Compress)) { throw "Wrong group or card: $group $url" }
            }
        }
        Write-Output "$group OK ($($seen.Count))"
    }
    return
}
$articles = [regex]::Match($html, '(?s)const articles = \[(.*?)\n\s*\];').Groups[1].Value
$filters = [regex]::Match($html, '(?s)const articleFilters = \{(.*?)\n\s*\};').Groups[1].Value
if (-not $articles -or -not $filters) { throw 'Article catalogue or category mapping could not be parsed.' }
$ids = [regex]::Matches($articles, '(?:["'']id["'']|\bid)\s*:\s*["'']([^"'']+)["'']') | ForEach-Object { $_.Groups[1].Value }
$entries = [regex]::Matches($filters, '["'']([^"'']+)["'']\s*:\s*\[([^\]]*)\]')
$registered = @{}
foreach ($entry in $entries) {
    $key = $entry.Groups[1].Value
    if ($registered.ContainsKey($key)) { throw "Duplicate category mapping: $key" }
    $registered[$key] = $entry.Groups[2].Value
    foreach ($tag in [regex]::Matches($entry.Groups[2].Value, '["'']([^"'']+)["'']')) {
        if ($tag.Groups[1].Value -notin @('gourmet','travel','hotel','vehicles','selection')) { throw "Unknown category for $key" }
    }
}
if ($ids.Count -eq 0) { throw 'No article IDs found.' }
$missing = @($ids | Where-Object { -not $registered.ContainsKey($_) })
if ($missing.Count) { throw "Articles missing explicit category registration: $($missing -join ', ')" }
Write-Output "Category registration verified: $($ids.Count) articles. Empty arrays explicitly mean all-articles only."
