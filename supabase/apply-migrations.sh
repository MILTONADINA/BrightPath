#!/bin/bash
# Script to apply all migrations using Supabase CLI
# Run this when database connection is available

echo "Applying database migrations..."
echo ""

# Apply migrations in order
supabase db push

echo ""
echo "Migrations applied. Running linter to check remaining issues..."
supabase db lint

echo ""
echo "Done!"

