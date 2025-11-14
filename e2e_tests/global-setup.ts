/**
 * Playwright Global Setup
 * Sets up environment variables needed for E2E tests
 */

async function globalSetup() {
  // Set environment variables for E2E tests
  // These should match your development/test Supabase project
  process.env.VITE_SUPABASE_URL = process.env.VITE_SUPABASE_URL || 'https://test.supabase.co';
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || 'test-anon-key';
  process.env.VITE_SUPABASE_PROJECT_ID = process.env.VITE_SUPABASE_PROJECT_ID || 'test-project';
  process.env.VITE_API_BASE_URL = process.env.VITE_API_BASE_URL || 'http://localhost:8080';
  process.env.VITE_STORAGE_ENCRYPTION_KEY = process.env.VITE_STORAGE_ENCRYPTION_KEY || 'dGVzdC1lbmNyeXB0aW9uLWtleS1mb3ItdGVzdHMtMTIzNDU2Nzg5MA==';

  // Set Playwright flag
  process.env.PLAYWRIGHT = 'true';
}

export default globalSetup;

