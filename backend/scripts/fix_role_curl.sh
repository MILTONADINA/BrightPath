#!/usr/bin/env bash
# Initialize tenant/role for the test admin user via the Supabase REST/Admin API.
set -uo pipefail

# Configuration: the target comes only from the environment. There is no default
# project, so this cannot act on production by omission (INV-SEC-045).
SupabaseUrl="${SUPABASE_URL:?SUPABASE_URL is required (no default target)}"
ServiceKey="${SUPABASE_SERVICE_ROLE_KEY:?SUPABASE_SERVICE_ROLE_KEY is required}"

auth_header=(-H "apikey: ${ServiceKey}" -H "Authorization: Bearer ${ServiceKey}" -H "Content-Type: application/json")

echo "Fetching users..."
UsersResponse=$(curl -fsS "${SupabaseUrl}/auth/v1/admin/users" "${auth_header[@]}") || {
    echo "An error occurred: failed to fetch users" >&2
    exit 1
}

UserId=$(printf '%s' "$UsersResponse" | python3 -c '
import json, sys
data = json.load(sys.stdin)
users = data.get("users", data if isinstance(data, list) else [])
match = next((u for u in users if u.get("email") == "admin@test.schoolhub"), None)
print(match["id"] if match else "")
')

if [ -z "$UserId" ]; then
    echo "User admin@test.schoolhub not found!" >&2
    exit 1
fi

echo "Found User ID: $UserId"

# Call RPC to initialize tenant/role
echo "Calling initialize_tenant_for_signup RPC..."
RpcBody=$(python3 -c "import json,sys; print(json.dumps({
    'p_user_id': sys.argv[1],
    'p_school_name': 'BrightPath Academy',
    'p_country_code': 'US',
    'p_currency': 'USD',
    'p_school_type': 'k12',
    'p_full_name': 'School Admin',
    'p_email': 'admin@test.schoolhub',
}))" "$UserId")

if curl -fsS -X POST "${SupabaseUrl}/rest/v1/rpc/initialize_tenant_for_signup" "${auth_header[@]}" -d "$RpcBody"; then
    echo "RPC Call Success!"
else
    echo "RPC Call Failed (might be already initialized?)"
    # Try direct insert into user_roles if RPC fails
    echo "Attempting direct role insert..."
    RoleBody=$(python3 -c "import json,sys; print(json.dumps({'user_id': sys.argv[1], 'role': 'admin'}))" "$UserId")
    if curl -fsS -X POST "${SupabaseUrl}/rest/v1/user_roles" "${auth_header[@]}" -d "$RoleBody"; then
        echo "Role Insert Success!"
    else
        echo "An error occurred: role insert failed" >&2
        exit 1
    fi
fi
