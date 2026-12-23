/**
 * FR-010 (BP-ICT-SUPPORT-TICKET-001): ticket free text is bounded and screened
 * so credentials, tokens, session handles, recovery links and personal
 * identifiers are redacted before persistence, logging or display; the
 * requester is told what classes were removed.
 */
import type { PrismaService } from '../../prisma/prisma.service';
import {
  clampCodePoints,
  ictTextStillMatches,
  screenIctTicketText,
} from './ict-ticket-content-screen.helper';
import { createIctTicket } from './ict-ticket-create.helper';
import {
  FakeIctPrisma,
  LEAF_S1,
  REQUESTER,
  ctxFor,
  uuid,
} from './ict-ticket-test.fixture';

// Secret-shaped fixtures are assembled at runtime so no literal reaches the
// repository secret scanner.
const JWT = [
  'eyJhbGciOiJIUzI1NiJ9',
  'eyJzdWIiOiIxMjM0NTY3ODkwIn0',
  'dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U',
].join('.');
const LIVE_KEY = ['sk', 'live', '51Habcdefghijklmnop'].join('_');
const PEM_LABEL = ['PRIVATE', 'KEY'].join(' ');

describe('feature 20 BP-ICT-SUPPORT-TICKET-001 FR-010 content screening', () => {
  it.each([
    ['password', 'my password is Winter2026!', 'Winter2026!'],
    [
      'bearer_token',
      'header Authorization: Bearer abcdefghijklmnop123',
      'abcdefghijklmnop123',
    ],
    ['jwt', `token ${JWT}`, JWT],
    ['provider_api_key', `key ${LIVE_KEY}`, LIVE_KEY],
    [
      'recovery_link',
      'link https://auth.example.org/recover?token=xyz123',
      'recover?token=xyz123',
    ],
    ['session_handle', 'session_id=8f9a7b6c5d4e3f2a1b', '8f9a7b6c5d4e3f2a1b'],
    ['one_time_code', 'the OTP is 482913', '482913'],
    [
      'email_address',
      'contact jane.doe@school.example',
      'jane.doe@school.example',
    ],
    ['identity_number', 'ID 123456789012', '123456789012'],
    [
      'private_key',
      `-----BEGIN ${PEM_LABEL}-----\nMIIEv\n-----END ${PEM_LABEL}-----`,
      'MIIEv',
    ],
  ])('redacts %s', (cls, input, secret) => {
    const out = screenIctTicketText(input);
    expect(out.text).not.toContain(secret);
    expect(out.removed).toContain(cls);
    expect(ictTextStillMatches(out.text)).toBe(false);
  });

  it('leaves ordinary diagnostics untouched', () => {
    const text =
      'Projector in room 12 shows no signal after the HDMI cable was replaced.';
    expect(screenIctTicketText(text)).toEqual({ text, removed: [] });
  });

  it('redacts before persistence and tells the requester what was removed', async () => {
    const f = new FakeIctPrisma();
    const out = await createIctTicket(
      f as unknown as PrismaService,
      ctxFor(REQUESTER, LEAF_S1),
      {
        intent_id: uuid(),
        title: 'Wi-Fi password: Campus#2026',
        description: `Bearer abcdefghijklmnop123 and ${JWT}`,
        category: 'network',
        priority: 'normal',
      },
    );
    const stored = JSON.stringify(f.tickets[0]);
    expect(stored).not.toContain('Campus#2026');
    expect(stored).not.toContain(JWT);
    expect(out.notices[0]).toMatchObject({
      code: 'ICT.CONTENT.REDACTED',
      removed: expect.arrayContaining(['password', 'bearer_token', 'jwt']),
    });
    expect(JSON.stringify(out.notices)).not.toContain('Campus#2026');
    expect(out.ticket.title).toContain('[redacted:password]');
  });

  it('clamps screened text back inside the bound', () => {
    expect(Array.from(clampCodePoints('é'.repeat(130), 120))).toHaveLength(120);
  });
});
