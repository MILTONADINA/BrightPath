import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/api/backendApi', () => ({ backendApi: { post: vi.fn() } }));
import { backendApi } from '@/lib/api/backendApi';
import { acceptCommDispatch, type CommDispatchInput } from '@/lib/api/comm-dispatch-accept';

/** Feature 09 FR-023: same-origin shared transport and durable retry intent. */
describe('dispatch acceptance transport', () => {
  beforeEach(() => vi.clearAllMocks());

  it('sends the DTO and matching Idempotency-Key without a caller-selected school', async () => {
    const input: CommDispatchInput = {
      intent_id: '11111111-1111-4111-8111-111111111111',
      message_ref: '22222222-2222-4222-8222-222222222222',
      audience_ref: '33333333-3333-4333-8333-333333333333',
      channels: ['sms'],
      reviewed_digest: 'a'.repeat(64),
    };
    const accepted = { message_id: 'message', operation_refs: ['operation'] };
    vi.mocked(backendApi.post).mockResolvedValue({ data: accepted });
    await expect(acceptCommDispatch(input)).resolves.toEqual(accepted);
    expect(backendApi.post).toHaveBeenCalledWith('/communication/dispatches', input, {
      headers: { 'Idempotency-Key': input.intent_id },
    });
    expect(input).not.toHaveProperty('organization_id');
  });
});
