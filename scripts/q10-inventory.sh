#!/usr/bin/env bash
# Re-generate Q-10 god-files inventory. Mirrors code-quality-gates.yml.
# Usage: bash scripts/q10-inventory.sh
set -euo pipefail
cd "$(dirname "$0")/.."

skip='types/database.types.ts|integrations/supabase/types.ts|lib/rbac/roles.ts|lib/rbac-constants.ts|lib/i18n-error-messages.ts|lib/constants/countries.ts|types/database.ts|types/common.ts|types/models/index.ts|lib/features/featureRegistry.ts|lib/features/planMatrix.ts|lib/error-messages.ts|lib/templates/csv-templates.ts'

echo "=== BACKEND SERVICES (limit 200) ==="
find backend/src -name "*.service.ts" -not -name "*.spec.ts" -exec wc -l {} \; 2>/dev/null | awk '$1 > 200' | sort -rn

echo
echo "=== BACKEND CONTROLLERS (limit 150) ==="
find backend/src -name "*.controller.ts" -not -name "*.spec.ts" -exec wc -l {} \; 2>/dev/null | awk '$1 > 150' | sort -rn

echo
echo "=== PORTAL FILES (limit 300) ==="
find apps/portal/src \( -name "*.ts" -o -name "*.tsx" \) ! -name "*.test.*" ! -name "*.spec.*" ! -path "*/tests/*" \
  -exec wc -l {} \; 2>/dev/null | awk '$1 > 300' | grep -Ev "$skip" | sort -rn

echo
echo "=== FLUTTER LIB (limit 200) ==="
find apps/flutter/lib -name "*.dart" ! -name "*.g.dart" ! -name "*.freezed.dart" ! -path "apps/flutter/lib/l10n/app_localizations*" \
  -exec wc -l {} \; 2>/dev/null | awk '$1 > 200' | sort -rn
