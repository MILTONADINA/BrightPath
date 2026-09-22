/**
 * PENDING-MIGRATION-COVERAGE: realtime_events @ 20260904120000_durable_realtime_event_feed.sql
 * PENDING-MIGRATION-COVERAGE: realtime_event_retention @ 20260904120000_durable_realtime_event_feed.sql
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

const migration = readFileSync(
  new URL('../20260904120000_durable_realtime_event_feed.sql', import.meta.url),
  'utf8',
);

describe('ADR-003 durable producer migration [PENDING MIGRATION — NOT DEPLOYED: realtime_events] [PENDING MIGRATION — NOT DEPLOYED: realtime_event_retention]', () => {
  it('creates a backend-only, tenant-scoped, size-bounded durable feed', () => {
    assert.ok(migration.includes('CREATE TABLE public.realtime_events'));
    assert.ok(migration.includes('tenant_id UUID NOT NULL'));
    assert.ok(migration.includes('octet_length(payload::text) <= 4096'));
    assert.ok(
      migration.includes(
        'ALTER TABLE public.realtime_events ENABLE ROW LEVEL SECURITY',
      ),
    );
    assert.ok(
      migration.includes(
        'REVOKE ALL ON TABLE public.realtime_events FROM anon, authenticated',
      ),
    );
    assert.doesNotMatch(migration, /CREATE POLICY[\s\S]+realtime_events/i);
  });

  for (const [table, operation, functionName] of [
    ['notifications', 'INSERT', 'enqueue_notification_realtime_event'],
    [
      'message_recipients',
      'INSERT',
      'enqueue_message_recipient_realtime_event',
    ],
    [
      'conversation_messages',
      'INSERT',
      'enqueue_conversation_message_realtime_events',
    ],
    [
      'attendance_records',
      'INSERT OR UPDATE',
      'enqueue_attendance_realtime_event',
    ],
    ['grades', 'INSERT OR UPDATE', 'enqueue_grade_realtime_events'],
    [
      'conversation_participants',
      'UPDATE',
      'enqueue_read_receipt_realtime_events',
    ],
  ]) {
    it(`co-commits ${table} mutations through an AFTER ${operation} database trigger`, () => {
      assert.match(
        migration,
        new RegExp(
          `AFTER ${operation}[\\s\\S]{0,80}ON public\\.${table}[\\s\\S]{0,100}` +
            `EXECUTE FUNCTION public\\.${functionName}\\(\\)`,
        ),
      );
    });
  }

  it('uses stable conflict keys and rejects cross-tenant message references', () => {
    assert.ok(
      migration.includes(
        'CONSTRAINT realtime_events_deduplication_key_key UNIQUE (deduplication_key)',
      ),
    );
    assert.ok(migration.includes('ON CONFLICT (deduplication_key) DO NOTHING'));
    assert.ok(
      migration.includes('Message recipient tenant does not match its message'),
    );
    assert.ok(
      migration.includes(
        'Conversation message tenant does not match its conversation',
      ),
    );
  });

  it('stores identifiers as hints rather than user-visible message content', () => {
    const payloadCalls = migration.match(/jsonb_build_object\([^\n]+/g) ?? [];
    assert.ok(payloadCalls.length > 0);
    for (const payloadCall of payloadCalls) {
      assert.doesNotMatch(
        payloadCall,
        /'(?:body|content|title|message|grade_value)'/i,
      );
    }
  });

  it('records a durable retention watermark for explicit resynchronization', () => {
    assert.ok(migration.includes('realtime_event_retention'));
    assert.ok(
      migration.includes('CREATE TABLE public.realtime_event_retention'),
    );
    assert.ok(migration.includes('pruned_through_cursor BIGINT NOT NULL'));
    assert.ok(
      migration.includes(
        "expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + INTERVAL '7 days')",
      ),
    );
  });
});
