param (
    [string]$SearchPattern,
    [string]$ReplaceWith,
    [string]$Directory = "d:\BrightPath\src\components"
)

$files = Get-ChildItem -Path $Directory -Recurse -Include "*.tsx", "*.ts"
foreach ($file in $files) {
    $content = Get-Content $file.FullName -Raw
    if ($content -match [regex]::Escape($SearchPattern)) {
        $newContent = $content -replace [regex]::Escape($SearchPattern), $ReplaceWith
        Set-Content -Path $file.FullName -Value $newContent -NoNewline
        Write-Host "Updated: $($file.FullName)"
    }
}
