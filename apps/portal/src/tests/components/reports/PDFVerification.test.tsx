import { describe, it, expect, vi } from 'vitest';

const stub = () => null;
vi.mock('@/components/ui/card', () => ({
  __esModule: true,
  default: stub,
  Card: stub,
  CardHeader: stub,
  CardFooter: stub,
  CardTitle: stub,
  CardDescription: stub,
  CardContent: stub,
}));
vi.mock('@/components/ui/badge', () => ({
  __esModule: true,
  default: stub,
  Badge: stub,
}));

describe('PDFVerification', () => {
  it('exports correctly', async () => {
    const mod = await import('@/components/reports/PDFVerification');
    expect(mod.PDFVerification).toBeDefined();
  });
});
