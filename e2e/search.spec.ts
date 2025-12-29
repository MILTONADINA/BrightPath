import { test, expect } from '@playwright/test';

/**
 * Search Functionality E2E Tests
 * Tests search endpoints
 * 
 * REQUIRES: unified-server.ts running on port 3001
 */

const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:3001';
const SEARCH_URL = `${BACKEND_URL}/api/search`;

test.describe('Search Functionality', () => {
  test('should perform global search across entities', async ({ request }) => {
    const response = await request.get(`${SEARCH_URL}?q=test&tenantId=11111111-1111-1111-1111-111111111111&limit=10`);
    
    // Strict check - response must be OK
    expect(response.ok()).toBe(true);
    
    const data = await response.json();
    
    // Strict checks - response must have required properties
    expect(data).toHaveProperty('query');
    expect(data).toHaveProperty('results');
    expect(data.results).toHaveProperty('students');
    expect(data.results).toHaveProperty('staff');
    expect(data.results).toHaveProperty('documents');
  });

  test('should return empty results for non-matching query', async ({ request }) => {
    const response = await request.get(
      `${SEARCH_URL}?q=nonexistentstudent12345&tenantId=11111111-1111-1111-1111-111111111111&limit=20`
    );
    
    // Strict check - response must be OK
    expect(response.ok()).toBe(true);
    
    const data = await response.json();
    
    // Strict check - must have results property
    expect(data).toHaveProperty('results');
    
    // Strict check - students array must be empty
    expect(data.results.students).toEqual([]);
  });

  test('should handle empty search query', async ({ request }) => {
    const response = await request.get(
      `${SEARCH_URL}?q=&tenantId=11111111-1111-1111-1111-111111111111`
    );
    
    // Strict check - response must be OK
    expect(response.ok()).toBe(true);
    
    const data = await response.json();
    
    // Strict check - must have results property
    expect(data).toHaveProperty('results');
  });

  test('should include query in response', async ({ request }) => {
    const searchTerm = 'John';
    const response = await request.get(
      `${SEARCH_URL}?q=${searchTerm}&tenantId=11111111-1111-1111-1111-111111111111`
    );
    
    // Strict check - response must be OK
    expect(response.ok()).toBe(true);
    
    const data = await response.json();
    
    // Strict check - query must match
    expect(data.query).toBe(searchTerm);
  });
});
