/**
 * FR-013 (BP-BLUEPRINT-0693-001) — biography and achievements render safely
 * (escaped, no active content), links are not clickable unless approved, and
 * unverified achievements are labelled "Not verified".
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, within, waitFor } from '@testing-library/react';

const mocks = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: mocks.get } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { tenant_id: 'tenant-1' } }) }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));

import { AlumniConsentRecordView } from '@/pages/alumni/consent/AlumniConsentRecordView';
import { approvedExternalLink, plainTextFromServer } from '@/pages/alumni/consent/alumni-consent-view-model';
import { ALUMNI_ID, renderWithQuery, routeGets, staffRecord } from './alumni-consent-test-utils';

beforeEach(() => { mocks.get.mockReset(); });

// What escapeFreeText on the server emits for hostile input.
const HOSTILE_ESCAPED =
  '&lt;script&gt;window.__pwned=1&lt;/script&gt;&lt;img src=x onerror=&quot;window.__pwned=2&quot;&gt; see javascript:alert(1) https://evil.example';

function renderRecord(overrides: Record<string, unknown>) {
  mocks.get.mockImplementation(routeGets({ record: { data: staffRecord(overrides) } }));
  return renderWithQuery(<AlumniConsentRecordView alumniId={ALUMNI_ID} />);
}

describe('FR-013 free text on the staff record', () => {
  it('renders hostile biography text as inert plain text', async () => {
    const { container } = renderRecord({ biography: { text: HOSTILE_ESCAPED, verification_label: 'UNVERIFIED' } });
    const bio = await screen.findByTestId('biography-text');
    expect(bio.textContent).toBe(
      '<script>window.__pwned=1</script><img src=x onerror="window.__pwned=2"> see javascript:alert(1) https://evil.example',
    );
    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('img')).toBeNull();
    expect(within(bio).queryByRole('link')).toBeNull();
    expect((window as unknown as { __pwned?: number }).__pwned).toBeUndefined();
    expect(bio.getAttribute('dir')).toBe('auto');
    expect(screen.getByText('Shown as plain text. Links in the biography are not clickable.')).toBeTruthy();
  });

  it('labels unverified achievements "Not verified" and only VERIFIED as verified', async () => {
    renderRecord({
      achievements: [
        { text: 'Founded a robotics club', verification_label: 'UNVERIFIED' },
        { text: 'National science prize', verification_label: 'VERIFIED' },
        { text: 'Board member &amp; mentor', verification_label: 'SELF_DECLARED' },
      ],
    });
    const items = await screen.findAllByTestId('achievement');
    expect(items).toHaveLength(3);
    expect(within(items[0]).getByText('Not verified')).toBeTruthy();
    expect(within(items[1]).getByText('Verified')).toBeTruthy();
    expect(within(items[2]).getByText('Not verified')).toBeTruthy();
    expect(within(items[2]).getByText('Board member & mentor')).toBeTruthy();
  });

  it('shows ungranted free text as not shared rather than blank', async () => {
    renderRecord({});
    expect(await screen.findByTestId('alumni-consent-record')).toBeTruthy();
    await waitFor(() => expect(screen.getAllByText('Not shared with staff')).toHaveLength(3));
  });

  it('makes only an approved https LinkedIn link clickable', async () => {
    renderRecord({ external_profile: { destination_class: 'LINKEDIN', url: 'https://www.linkedin.com/in/amina' } });
    const link = await screen.findByRole('link', { name: 'LinkedIn profile (opens in a new tab)' });
    expect(link.getAttribute('href')).toBe('https://www.linkedin.com/in/amina');
    expect(link.getAttribute('rel')).toContain('noopener');
  });

  it.each([
    ['javascript scheme', { destination_class: 'LINKEDIN', url: 'javascript:alert(1)' }],
    ['plain http', { destination_class: 'LINKEDIN', url: 'http://www.linkedin.com/in/amina' }],
    ['unapproved host', { destination_class: 'LINKEDIN', url: 'https://linkedin.com.evil.example/in/amina' }],
    ['unapproved class', { destination_class: 'PERSONAL_SITE', url: 'https://amina.example' }],
    ['credentials in url', { destination_class: 'LINKEDIN', url: 'https://user:pw@www.linkedin.com/in/amina' }],
  ])('does not render a link for %s', async (_label, external_profile) => {
    renderRecord({ external_profile });
    expect(await screen.findByText('Link not approved; not shown')).toBeTruthy();
    expect(screen.queryAllByRole('link')).toHaveLength(0);
    expect(screen.queryByText(external_profile.url)).toBeNull();
  });

  it('reverses server escaping with &amp; last so escaped entities stay literal', () => {
    expect(plainTextFromServer('&amp;lt;b&amp;gt;')).toBe('&lt;b&gt;');
    expect(plainTextFromServer('Tom &amp; Jerry&#39;s')).toBe("Tom & Jerry's");
    expect(approvedExternalLink(null)).toBeNull();
  });
});
