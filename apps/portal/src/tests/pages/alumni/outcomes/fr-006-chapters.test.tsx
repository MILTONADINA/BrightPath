/**
 * FR-006 (BP-BLUEPRINT-0728-001): a regional chapter is separately approved
 * and uses only consented coarse location plus a cohort and purpose grant; a
 * suppressed projection never creates membership or claims implementation.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, fireEvent, waitFor, within } from '@testing-library/react';
import { ChapterPanel } from '@/pages/alumni/outcomes/ChapterPanel';
import type { AlumniChapter } from '@/lib/api/alumni-outcomes';
import { envelopeError, ORG, renderWithProviders } from './outcome-test-utils';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'person' }, getCurrentOrganizationId: () => null, hasAnyRole: () => false }) }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: vi.fn(), post: vi.fn() } }));
import { backendApi } from '@/lib/api/backendApi';
const get = backendApi.get as unknown as ReturnType<typeof vi.fn>;
const post = backendApi.post as unknown as ReturnType<typeof vi.fn>;

const CHAPTER_ID = '44444444-4444-4444-8444-444444444444';
function chapter(overrides: Partial<AlumniChapter> = {}): AlumniChapter {
  return {
    id: CHAPTER_ID, name: 'Mombasa alumni', region_level: 'REGION', region_code: 'KE-28',
    international: false, state: 'PENDING_APPROVAL', implementation: 'NOT_ACTIVE',
    inferred_members: 0, wire_authority: false, reviewed_digest: 'a'.repeat(64), ...overrides,
  };
}

beforeEach(() => vi.clearAllMocks());

describe('FR-006 regional chapters', () => {
  it('a pending chapter reads Not active and lists no members', async () => {
    get.mockResolvedValueOnce({ data: { data: [chapter()], next_cursor: null } });
    renderWithProviders(<ChapterPanel orgId={ORG} isAdmin isOnline />);
    const card = await screen.findByTestId('alumni-chapter-card');
    expect(card).toHaveAttribute('data-state', 'not-active');
    expect(within(card).getByText('Not active')).toBeInTheDocument();
    expect(within(card).getByText(/No members are inferred/)).toBeInTheDocument();
    expect(within(card).queryByText(/members:/i)).not.toBeInTheDocument();
  });

  it('an approved chapter still makes no implementation claim', async () => {
    get.mockResolvedValueOnce({
      data: { data: [chapter({ state: 'APPROVED', implementation: 'APPROVED_NO_IMPLEMENTATION_CLAIM' })], next_cursor: null },
    });
    renderWithProviders(<ChapterPanel orgId={ORG} isAdmin isOnline />);
    const card = await screen.findByTestId('alumni-chapter-card');
    expect(within(card).getByText('Approved')).toBeInTheDocument();
    expect(within(card).getByText(/none are inferred, and no activity is claimed/)).toBeInTheDocument();
    expect(within(card).queryByRole('button', { name: 'Approve chapter' })).not.toBeInTheDocument();
  });

  it('APPROVED state without the approval claim stays Not active', async () => {
    get.mockResolvedValueOnce({ data: { data: [chapter({ state: 'APPROVED', implementation: 'NOT_ACTIVE' })], next_cursor: null } });
    renderWithProviders(<ChapterPanel orgId={ORG} isAdmin isOnline />);
    expect(await screen.findByTestId('alumni-chapter-card')).toHaveAttribute('data-state', 'not-active');
  });

  it('approval sends an Idempotency-Key and only the declared body fields', async () => {
    get.mockResolvedValue({ data: { data: [chapter()], next_cursor: null } });
    post.mockResolvedValueOnce({ data: chapter({ state: 'APPROVED', implementation: 'APPROVED_NO_IMPLEMENTATION_CLAIM' }) });
    renderWithProviders(<ChapterPanel orgId={ORG} isAdmin isOnline />);
    await screen.findByTestId('alumni-chapter-card');
    fireEvent.change(screen.getByLabelText(/Approval record reference/), { target: { value: 'BOARD-2026-11' } });
    fireEvent.click(screen.getByRole('button', { name: 'Approve chapter' }));
    await waitFor(() => expect(post).toHaveBeenCalled());
    const [url, body, config] = post.mock.calls[0];
    expect(url).toBe(`/alumni/chapters/${CHAPTER_ID}/approve`);
    expect(body).toEqual({
      organization_id: ORG,
      approval_ref: 'BOARD-2026-11',
      reviewed_digest: 'a'.repeat(64),
      intent_id: config.headers['Idempotency-Key'],
    });
    expect(typeof config.headers['Idempotency-Key']).toBe('string');
  });

  it('a self-approval refusal is shown by its code', async () => {
    get.mockResolvedValue({ data: { data: [chapter()], next_cursor: null } });
    post.mockRejectedValueOnce(envelopeError('ALUMNI.CHAPTER.APPROVAL_REQUIRED'));
    renderWithProviders(<ChapterPanel orgId={ORG} isAdmin isOnline />);
    await screen.findByTestId('alumni-chapter-card');
    fireEvent.change(screen.getByLabelText(/Approval record reference/), { target: { value: 'X' } });
    fireEvent.click(screen.getByRole('button', { name: 'Approve chapter' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('someone other than its creator');
  });

  it('creating a chapter sends a coarse code, both grants, intent_id and the matching Idempotency-Key', async () => {
    get.mockResolvedValue({ data: { data: [], next_cursor: null } });
    post.mockResolvedValueOnce({ data: chapter() });
    renderWithProviders(<ChapterPanel orgId={ORG} isAdmin isOnline />);
    fireEvent.click(await screen.findByRole('button', { name: 'Propose a chapter' }));
    fireEvent.change(screen.getByLabelText(/Chapter name/), { target: { value: 'Kenya alumni' } });
    fireEvent.change(screen.getByLabelText(/Country code/), { target: { value: 'ke' } });
    fireEvent.change(screen.getByLabelText(/Purpose grant reference/), { target: { value: 'PG-1' } });
    fireEvent.change(screen.getByLabelText(/Cohort grant reference/), { target: { value: 'CG-1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Propose chapter' }));
    await waitFor(() => expect(post).toHaveBeenCalled());
    const [url, body, config] = post.mock.calls[0];
    expect(url).toBe('/alumni/chapters');
    expect(body).toMatchObject({ organization_id: ORG, name: 'Kenya alumni', region_level: 'COUNTRY', region_code: 'KE', purpose_grant_ref: 'PG-1', cohort_grant_ref: 'CG-1' });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('non-administrators see chapter cards but no create or approve forms', async () => {
    get.mockResolvedValueOnce({ data: { data: [chapter()], next_cursor: null } });
    renderWithProviders(<ChapterPanel orgId={ORG} isAdmin={false} isOnline />);
    await screen.findByTestId('alumni-chapter-card');
    expect(screen.queryByRole('button', { name: 'Propose a chapter' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Approve chapter' })).not.toBeInTheDocument();
  });

  it('requests a bounded keyset page', async () => {
    get.mockResolvedValueOnce({ data: { data: [], next_cursor: null } });
    renderWithProviders(<ChapterPanel orgId={ORG} isAdmin isOnline />);
    expect(await screen.findByText('Nothing to show yet')).toBeInTheDocument();
    expect(get.mock.calls[0][1].params).toEqual({ organization_id: ORG, limit: 25 });
  });
});
