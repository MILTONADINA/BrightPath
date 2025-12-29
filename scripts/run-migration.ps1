# Simple migration script - uses $serviceKey variable from your terminal
Write-Host "Executing migration..." -ForegroundColor Cyan

# Read SQL
$sql = Get-Content "$PSScriptRoot\bulk-invitation-function.sql" -Raw

# Use the $serviceKey variable you already have set
$headers = @{
    "apikey" = $serviceKey
    "Authorization" = "Bearer $serviceKey"
    "Content-Type" = "application/json"
}

$body = @{ query = $sql } | ConvertTo-Json

try {
    Invoke-RestMethod -Uri "https://goyccjlekcczyyjipcqx.supabase.co/rest/v1/rpc/exec_sql" -Method POST -Headers $headers -Body $body
    Write-Host "SUCCESS!" -ForegroundColor Green
} catch {
    Write-Host "Opening SQL Editor..." -ForegroundColor Yellow
    Start-Process "https://supabase.com/dashboard/project/goyccjlekcczyyjipcqx/sql/new"
    Write-Host "Paste and run the SQL" -ForegroundColor Cyan
}
