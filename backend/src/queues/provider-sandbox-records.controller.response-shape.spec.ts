import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { selectHonouringPrisma } from '../common/testing/prisma-select.spec-helper';
import {
  TENANT,
  makeWebhookPrisma,
} from '../integrations/testing/webhook-prisma.fixture';
import { ProviderSandboxRecordsController } from './provider-sandbox-records.controller';
import { ProviderSandboxRecorderService } from './provider-sandbox-recorder.service';

/** INV-CONTRACT-023: the sandbox records read publishes its selected rows and cursor. */
const record = (id: string, matched: boolean) => ({
  id,
  tenant_id: TENANT,
  run_id: '66666666-6666-4666-8666-666666666666',
  case_id: 'signature-mismatch',
  environment: 'sandbox',
  expected_outcome: 'denied',
  observed_outcome: matched ? 'denied' : 'accepted',
  reason_class: 'signature',
  matched,
  real_effect: false,
  recorded_by: null,
  recorded_at: new Date('2026-11-10T12:00:00Z'),
});

describe('INV-CONTRACT-023 provider sandbox records response matches its published DTO', () => {
  it('list: a page with a cursor and the last page', async () => {
    const raw = makeWebhookPrisma();
    const first = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    const second = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
    raw.provider_sandbox_case_records.findMany
      .mockResolvedValueOnce([record(first, true), record(second, false)])
      .mockResolvedValueOnce([record(second, false)]);
    const service = new ProviderSandboxRecorderService(
      selectHonouringPrisma(raw) as never,
    );
    const pages = [
      await service.list(TENANT, 1),
      await service.list(TENANT, 1, first),
    ];
    expect(pages.map((p) => p.next_cursor)).toEqual([first, null]);
    expect(
      pages.flatMap((page) =>
        routeResponseMismatches(ProviderSandboxRecordsController, 'list', page),
      ),
    ).toEqual([]);
  });
});
