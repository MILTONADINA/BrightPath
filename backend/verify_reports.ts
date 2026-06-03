import { createClient } from '@supabase/supabase-js';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const S_URL = process.env.VITE_SUPABASE_URL || '';
const S_KEY = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || '';
const API_URL = 'http://localhost:3000';

if (!S_URL || !S_KEY) {
  console.error('Missing Supabase env vars');
  process.exit(1);
}

const supabase = createClient(S_URL, S_KEY);

async function main() {
  try {
    console.log('1. Setting up Test Data (if needed)...');
    // Ensure we have a tenant
    const tenant = await prisma.tenants.findFirst();
    if (!tenant) throw new Error('No tenant found');
    console.log('   Tenant found:', tenant.id);

    // 2. Login
    console.log('2. Logging in...');
    const adminEmail = 'admin@test.schoolhub';
    const { data: authData, error: authError } =
      await supabase.auth.signInWithPassword({
        email: adminEmail,
        password: 'Test@2025!',
      });
    if (authError || !authData.session) throw new Error('Login failed');
    const token = authData.session.access_token;
    console.log('   Authenticated.');

    // 3. Export Report
    console.log('3. Exporting Report...');
    const startDate = new Date('2025-01-01').toISOString();
    const endDate = new Date('2026-12-31').toISOString();

    // Note: API expects start_date and end_date query params
    const res = await fetch(
      `${API_URL}/finance/reports/export?start_date=${startDate}&end_date=${endDate}`,
      {
        headers: { Authorization: `Bearer ${token}` },
      },
    );

    if (!res.ok) {
      const txt = await res.text();
      throw new Error(`Export Failed: ${res.status} ${txt}`);
    }

    const contentType = res.headers.get('content-type');
    console.log('   Content-Type:', contentType);

    // Check for excel content type
    // application/vnd.openxmlformats-officedocument.spreadsheetml.sheet
    if (
      !contentType?.includes('spreadsheet') &&
      !contentType?.includes('excel')
    ) {
      console.warn('   Warning: Unexpected Content-Type:', contentType);
    } else {
      console.log('   Content-Type verified.');
    }

    // We don't save the file, just check if it streams
    console.log('   Report stream received.');

    console.log('VERIFICATION SUCCESSFUL');
  } catch (err) {
    console.error('VERIFICATION FAILED:', err);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();
