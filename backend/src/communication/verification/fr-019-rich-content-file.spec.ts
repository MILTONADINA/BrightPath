import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { RICH_CONTENT_SANITIZER_VERSION } from '../../common/rich-content-allowlist.helper';
import {
  CONVERSATION_MESSAGE_SANITIZER_VERSION,
  sanitizeMessageForHistory,
} from '../../messages/conversation-message-sanitizer.helper';
import { durableMessageAttachments } from '../../messages/messages-attachment.helper';

/**
 * features/feature-09 FR-019 (BP-COMMS-VERIFICATION-001) with FR-006 / FR-025:
 * rich-content and file attacks. Hostile markup is reduced to the allowlisted bare
 * form before it is stored or replayed from history, and an attachment is accepted
 * only as a confirmed, tenant-owned file-lifecycle upload, never as a public or
 * provider URL. Mutation proof: widen the allowlist, keep attributes, or store the
 * submitted URL, and the cases fail. Written, not run.
 */

const TENANT = '11111111-1111-4111-8111-111111111111';
const SENDER = '22222222-2222-4222-8222-222222222222';
const SIGNED =
  'https://project.supabase.co/storage/v1/object/sign/uploads/tenant-1/chat/photo.png?token=abc';

const LIVE_MARKUP =
  /<\s*(script|img|svg|iframe|a|object|embed|style|form|input|video|audio|math)\b/i;
const EVENT_HANDLER = /\son[a-z]+\s*=/i;

describe('FR-019 rich-content attacks', () => {
  it.each([
    ['script element', '<script>alert(1)</script>hello'],
    ['unterminated script', 'hello<script>alert(1)'],
    ['split script tag', '<scr<script>ipt>alert(1)</script>'],
    ['image with onerror', '<img src=x onerror=alert(1)>'],
    ['svg onload', '<svg onload=alert(1)><circle/></svg>'],
    ['javascript link', '<a href="javascript:alert(1)">click</a>'],
    [
      'data URI iframe',
      '<iframe src="data:text/html;base64,PHNjcmlwdD4="></iframe>',
    ],
    ['nested angle brackets', '<<b>script>alert(1)<</b>/script>'],
    ['mixed case', '<ScRiPt>alert(1)</sCrIpT>'],
    ['tracking pixel', '<img src="https://t.example/p.gif" width=1 height=1>'],
    ['form', '<form action="https://evil.example"><input name=pin></form>'],
  ])('neutralizes %s', (_label, input) => {
    const out = sanitizeMessageForHistory(input);
    expect(out).not.toMatch(LIVE_MARKUP);
    expect(out).not.toMatch(EVENT_HANDLER);
    expect(out.toLowerCase()).not.toContain('javascript:');
    expect(out.toLowerCase()).not.toContain('data:');
  });

  it('keeps allowlisted formatting bare, stripping every attribute', () => {
    expect(
      sanitizeMessageForHistory('<b onclick="steal()" class="x">bold</b>'),
    ).toBe('<b>bold</b>');
  });

  it('removes bidirectional overrides used to disguise text direction', () => {
    expect(sanitizeMessageForHistory('invoice‮gnp.exe')).toBe('invoicegnp.exe');
  });

  it('removes control characters, so no input can forge the placeholder tokens', () => {
    const out = sanitizeMessageForHistory('\u00010\u0002<script>x</script>');
    expect(out).not.toMatch(LIVE_MARKUP);
    expect(out).not.toContain('\u0001');
  });

  it('is idempotent: sanitizing stored history again changes nothing', () => {
    const once = sanitizeMessageForHistory(
      '<p>Hi <i>there</i> <img src=x onerror=1></p>',
    );
    expect(sanitizeMessageForHistory(once)).toBe(once);
  });

  it('records the rule set that produced each stored version', () => {
    expect(CONVERSATION_MESSAGE_SANITIZER_VERSION).toBe(
      RICH_CONTENT_SANITIZER_VERSION,
    );
  });
});

function filesPrisma(found: { id: string; path: string } | null) {
  return { file_records: { findFirst: jest.fn().mockResolvedValue(found) } };
}

async function refusal(p: Promise<unknown>): Promise<DomainException> {
  const err = await p.then(
    () => null,
    (e: unknown) => e,
  );
  expect(err).toBeInstanceOf(DomainException);
  return err as DomainException;
}

describe('FR-019 file attacks', () => {
  it.each([
    ['a public URL', 'https://cdn.example.com/photo.png'],
    ['a provider media URL', 'https://api.provider.example/media/ME123'],
    ['a javascript URL', 'javascript:alert(1)'],
    ['a data URI', 'data:image/png;base64,iVBORw0KGgo='],
    [
      'a public bucket path',
      'https://project.supabase.co/storage/v1/object/public/uploads/x.png',
    ],
    [
      'the signed marker smuggled into the query',
      'https://evil.example/x?/storage/v1/object/sign/uploads/a.png',
    ],
    ['a relative path', '/storage/v1/object/sign/uploads/a.png'],
  ])('refuses %s before any file lookup', async (_label, url) => {
    const prisma = filesPrisma({ id: 'f-1', path: 'x' });
    const err = await refusal(
      durableMessageAttachments(prisma as never, url, 'cm-1', TENANT, SENDER),
    );
    expect(err.code).toBe(ErrorCode.VALIDATION_FIELD_INVALID);
    expect(prisma.file_records.findFirst).not.toHaveBeenCalled();
  });

  it('refuses a signed URL for a file the sender did not upload in this tenant', async () => {
    const prisma = filesPrisma(null);
    const err = await refusal(
      durableMessageAttachments(
        prisma as never,
        SIGNED,
        'cm-1',
        TENANT,
        SENDER,
      ),
    );
    expect(err.code).toBe(ErrorCode.FILE_NOT_FOUND);
    expect(prisma.file_records.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          uploaded_by: SENDER,
          category: 'chat_attachment',
          deleted_at: null,
        }),
      }),
    );
  });

  it('stores the confirmed file id, never the submitted URL or its token', async () => {
    const prisma = filesPrisma({
      id: 'file-1',
      path: 'tenant-1/chat/photo.png',
    });
    const stored = await durableMessageAttachments(
      prisma as never,
      SIGNED,
      'cm-1',
      TENANT,
      SENDER,
    );
    expect(stored).toEqual({
      clientMessageId: 'cm-1',
      fileId: 'file-1',
      path: 'tenant-1/chat/photo.png',
    });
    expect(JSON.stringify(stored)).not.toContain('token=');
    expect(JSON.stringify(stored)).not.toContain('https://');
  });
});
