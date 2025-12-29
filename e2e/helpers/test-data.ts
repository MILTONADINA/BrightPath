/**
 * Test Data Seeding Utilities
 * 
 * Provides functions to seed test data for E2E tests.
 * Ensures tests have required data and can verify actual functionality.
 */

import { Page } from '@playwright/test';

export interface TransportRouteData {
  name: string;
  description?: string;
  vehicle_number: string;
  driver_name: string;
  driver_phone: string;
  capacity: number;
  monthly_fee: number;
  tenant_id: string;
}

/**
 * Get Supabase client with service role key
 */
async function getSupabaseClient() {
  const { createClient } = await import('@supabase/supabase-js');
  const dotenv = await import('dotenv');
  dotenv.config();

  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseKey) {
    throw new Error('Missing Supabase credentials for test data seeding');
  }

  return createClient(supabaseUrl, supabaseKey);
}

/**
 * Seed a transport route for testing
 */
export async function seedTransportRoute(
  tenantId: string,
  routeData?: Partial<TransportRouteData>
): Promise<string> {
  const supabase = await getSupabaseClient();

  const defaultRoute: TransportRouteData = {
    name: `Test Route ${Date.now()}`,
    description: 'Test route for E2E testing',
    vehicle_number: `TEST-${Date.now()}`,
    driver_name: 'Test Driver',
    driver_phone: '+254712345678',
    capacity: 40,
    monthly_fee: 3000,
    tenant_id: tenantId,
    ...routeData,
  };

  const { data, error } = await supabase
    .from('transport_routes')
    .insert(defaultRoute)
    .select('id')
    .single();

  if (error) {
    throw new Error(`Failed to seed transport route: ${error.message}`);
  }

  return data.id;
}

/**
 * Clean up test transport routes
 */
export async function cleanupTransportRoutes(tenantId: string): Promise<void> {
  const supabase = await getSupabaseClient();
  await supabase
    .from('transport_routes')
    .delete()
    .eq('tenant_id', tenantId)
    .like('name', 'Test Route%');
}

/**
 * Get tenant ID for a test user
 */
export async function getTenantIdForUser(userEmail: string): Promise<string> {
  const supabase = await getSupabaseClient();
  const { data: profile, error } = await supabase
    .from('profiles')
    .select('tenant_id')
    .eq('email', userEmail)
    .single();

  if (error || !profile?.tenant_id) {
    throw new Error(`Failed to get tenant ID for user ${userEmail}: ${error?.message || 'No tenant_id found'}`);
  }

  return profile.tenant_id;
}

/**
 * Wait for data to load in the UI - strict version
 */
export async function waitForDataLoad(
  page: Page, 
  options: {
    testId?: string;
    heading?: string | RegExp;
    table?: boolean;
  },
  timeout: number = 30000
): Promise<void> {
  // Wait for loading spinner to disappear
  const loadingSpinner = page.locator('[data-testid="loading"], [class*="loading"], [class*="spinner"]');
  await loadingSpinner.waitFor({ state: 'hidden', timeout: 10000 }).catch(() => {
    // Loading spinner might not exist, that's okay
  });

  // Wait for specific data container
  if (options.testId) {
    await page.waitForSelector(`[data-testid="${options.testId}"]`, { state: 'visible', timeout: 10000 });
  }

  // Wait for heading if specified (supports string or regex)
  if (options.heading) {
    if (options.heading instanceof RegExp) {
      await page.getByRole('heading').filter({ hasText: options.heading }).first().waitFor({ state: 'visible', timeout });
    } else {
      await page.getByRole('heading', { name: options.heading, exact: false }).first().waitFor({ state: 'visible', timeout });
    }
  }

  // Wait for table if specified
  if (options.table) {
    await page.locator('table').waitFor({ state: 'visible', timeout: 10000 });
  }
}

