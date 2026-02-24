
$ErrorActionPreference = "Stop"

# Configuration
$SupabaseUrl = "https://goyccjlekcczyyjipcqx.supabase.co"
$ServiceKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdveWNjamxla2Njenl5amlwY3F4Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2NDI4MDg2OSwiZXhwIjoyMDc5ODU2ODY5fQ.5r9huwx4_cAYUD_QowH5OdbsBOuVWyKC_gEQ3e2RBK4"

$Headers = @{
    "apikey" = $ServiceKey
    "Authorization" = "Bearer $ServiceKey"
    "Content-Type" = "application/json"
}

Write-Host "Fetching users..."
try {
    $UsersResponse = Invoke-RestMethod -Uri "$SupabaseUrl/auth/v1/admin/users" -Method Get -Headers $Headers
    $User = $UsersResponse.users | Where-Object { $_.email -eq 'admin@test.schoolhub' }

    if (-not $User) {
        Write-Error "User admin@test.schoolhub not found!"
    }

    $UserId = $User.id
    Write-Host "Found User ID: $UserId"

    # Call RPC to initialize tenant/role
    Write-Host "Calling initialize_tenant_for_signup RPC..."
    
    $RpcBody = @{
        p_user_id = $UserId
        p_school_name = "BrightPath Academy"
        p_country_code = "US"
        p_currency = "USD"
        p_school_type = "k12"
        p_full_name = "School Admin"
        p_email = "admin@test.schoolhub"
    } | ConvertTo-Json

    try {
        $RpcResponse = Invoke-RestMethod -Uri "$SupabaseUrl/rest/v1/rpc/initialize_tenant_for_signup" -Method Post -Headers $Headers -Body $RpcBody
        Write-Host "RPC Call Success!"
    } catch {
        Write-Host "RPC Call Failed (might be already initialized?): $_"
        # Try direct insert into user_roles if RPC fails
        Write-Host "Attempting direct role insert..."
        
        $RoleBody = @{
            user_id = $UserId
            role = "admin"
        } | ConvertTo-Json

        Invoke-RestMethod -Uri "$SupabaseUrl/rest/v1/user_roles" -Method Post -Headers $Headers -Body $RoleBody
        Write-Host "Role Insert Success!"
    }

} catch {
    Write-Error "An error occurred: $_"
}
