import { rest } from 'msw';

export const handlers = [
  // Mock the "whoami" or "/api/auth/me" endpoint used by onboarding hooks
  rest.get('/api/auth/me', (req, res, ctx) => {
    return res(ctx.status(200), ctx.json({ id: 'test-user', email: 'test@example.com' }));
  }),

  // Add other handlers as needed for your tests
];
