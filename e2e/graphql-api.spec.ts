import { test, expect } from '@playwright/test';

/**
 * GraphQL API E2E Tests
 * Tests the GraphQL endpoint with queries and mutations
 * 
 * REQUIRES: unified-server.ts running on port 3001
 */

const GRAPHQL_URL = process.env.BACKEND_URL ? `${process.env.BACKEND_URL}/graphql` : 'http://localhost:3001/graphql';

test.describe('GraphQL API', () => {
  test('should have GraphQL endpoint accessible', async ({ request }) => {
    // Strict check - endpoint must respond
    const response = await request.post(GRAPHQL_URL, {
      data: {
        query: `{ __typename }`,
      },
    });
    
    // Strict check - response must be OK
    expect(response.ok()).toBe(true);
    
    const data = await response.json();
    // Strict check - must have data property
    expect(data).toHaveProperty('data');
  });

  test('should query students via GraphQL', async ({ request }) => {
    const query = `
      query GetStudents($tenantId: ID!) {
        students(tenantId: $tenantId, limit: 10) {
          id
          firstName
          lastName
          admissionNumber
          currentStatus
        }
      }
    `;

    const response = await request.post(GRAPHQL_URL, {
      data: {
        query,
        variables: {
          tenantId: '11111111-1111-1111-1111-111111111111',
        },
      },
    });

    // Strict check - response must be OK
    expect(response.ok()).toBe(true);
    
    const data = await response.json();
    // Strict check - must have data property
    expect(data).toHaveProperty('data');
    
    // Strict check - data.students must be an array
    expect(Array.isArray(data.data?.students)).toBe(true);
  });

  test('should handle GraphQL errors properly', async ({ request }) => {
    const query = `
      query InvalidQuery {
        nonExistentField
      }
    `;

    const response = await request.post(GRAPHQL_URL, {
      data: {
        query,
      },
    });

    // Strict check - response must be OK (GraphQL returns 200 even for errors)
    expect(response.ok()).toBe(true);
    
    const data = await response.json();
    // Strict check - must have errors property for invalid queries
    expect(data).toHaveProperty('errors');
  });
});
