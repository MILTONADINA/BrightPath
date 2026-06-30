#!/usr/bin/env bash
# Opens the Supabase SQL Editor and reminds where the migration SQL lives.
set -uo pipefail

echo "Opening Supabase SQL Editor..."
open "https://supabase.com/dashboard/project/goyccjlekcczyyjipcqx/sql/new" >/dev/null 2>&1 || true
echo ""
echo "Copy the SQL from: /Users/milto/Projects/BrightPath/scripts/bulk-invitation-function.sql"
echo "Paste it into the SQL Editor"
echo "Click RUN"
echo "Then reload your browser"
