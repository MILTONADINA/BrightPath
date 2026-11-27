// Shared fixtures for the FR-008 / US-45.6 success-story editor tests.
// Not a test file itself. Authored, not run (owner order 2026-11-10).

import { fireEvent, render, screen, within, type RenderResult } from '@testing-library/react';
import type userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import SuccessStoryEditor from '../SuccessStoryEditor';

export const STORY_ID = '55555555-5555-4555-8555-555555555555';
export const SUBJECT_ID = '66666666-6666-4666-8666-666666666666';

type User = ReturnType<typeof userEvent.setup>;
type Post = (url: string, body: Record<string, unknown>, cfg?: unknown) => Promise<{ data: unknown }>;

export function httpError(status: number, code: string, details?: Record<string, unknown>) {
  return { isAxiosError: true, response: { status, data: { error: { code, message: 'x', details } } } };
}

export function networkError() {
  return { isAxiosError: true, message: 'Network Error' };
}

export function draftRow(overrides: Record<string, unknown> = {}) {
  return {
    id: STORY_ID,
    tenant_id: 't1',
    organization_id: 'o1',
    subject_alumni_id: SUBJECT_ID,
    headline: 'From our lab to a vaccine plant',
    body: 'She trained here and now leads quality control.',
    state: 'DRAFT',
    version: 1,
    created_by: 'u1',
    ...overrides,
  };
}

export function claimRow(version = 1) {
  return { id: 'c1', story_id: STORY_ID, story_version: version, evidence_ref: 'EV-1', verified_at: '2026-11-12T10:00:00.000Z' };
}

export function authorityRow(fields: string[], overrides: Record<string, unknown> = {}) {
  return {
    id: 'a1',
    story_id: STORY_ID,
    basis: 'SUBJECT_CONSENT',
    receipt_ref: 'RC-1',
    approved_fields: fields,
    recorded_at: '2026-11-12T10:05:00.000Z',
    revoked_at: null,
    ...overrides,
  };
}

export function publicationRow(body: Record<string, unknown>) {
  return {
    id: 'p1',
    story_id: STORY_ID,
    audience: body.audience,
    fields: body.fields,
    media_object_refs: [],
    expires_at: body.expires_at,
    published_at: '2026-11-12T10:10:00.000Z',
    withdrawn_at: null,
  };
}

/** A post mock that answers every story route like the real service. */
export function happyBackend(approved: string[] = ['HEADLINE', 'BODY']): Post {
  let version = 1;
  return async (url, body) => {
    if (url === '/alumni/success-stories') return { data: draftRow({ headline: body.headline, body: body.body }) };
    if (url.endsWith('/claim-verifications')) return { data: claimRow(version) };
    if (url.endsWith('/subject-authorities')) return { data: authorityRow((body.approved_fields as string[]) ?? approved) };
    if (url.endsWith('/publications')) return { data: publicationRow(body) };
    if (url.endsWith('/withdraw')) {
      if (body.kind === 'CORRECTED') version += 1;
      return { data: { id: STORY_ID, kind: body.kind, publications_closed: 1 } };
    }
    throw new Error(`unexpected ${url}`);
  };
}

export function renderEditor(search = `?subject=${SUBJECT_ID}`): RenderResult {
  return render(
    <MemoryRouter initialEntries={[`/alumni/success-stories${search}`]}>
      <Routes>
        <Route path="/alumni/success-stories" element={<SuccessStoryEditor />} />
      </Routes>
    </MemoryRouter>,
  );
}

export async function saveDraft(user: User) {
  const form = screen.getByRole('form', { name: 'Story draft' });
  await user.type(within(form).getByLabelText(/^Headline/), 'From our lab to a vaccine plant');
  await user.type(within(form).getByLabelText(/^Story text/), 'She trained here and now leads quality control.');
  await user.click(within(form).getByRole('button', { name: 'Save draft' }));
  await screen.findByTestId('story-draft-saved');
}

export async function verifyClaim(user: User) {
  const form = screen.getByRole('form', { name: 'Claim verification' });
  await user.type(within(form).getByLabelText(/Evidence reference/), 'EV-1');
  await user.click(within(form).getByRole('button', { name: 'Record claim verification' }));
}

export async function recordAuthority(user: User, fieldLabels: string[]) {
  const form = await screen.findByRole('form', { name: 'Subject authority' });
  await user.click(within(form).getByLabelText('Consent from the person in the story'));
  await user.type(within(form).getByLabelText(/receipt reference/), 'RC-1');
  for (const l of fieldLabels) await user.click(within(form).getByLabelText(l));
  await user.click(within(form).getByRole('button', { name: /Record subject authority/ }));
}

export async function chooseSettings(user: User, fieldLabels: string[], audience = 'Public') {
  const group = await screen.findByRole('group', { name: 'Publication settings' });
  for (const l of fieldLabels) await user.click(within(group).getByLabelText(l));
  await user.click(within(group).getByLabelText(audience));
  fireEvent.change(within(group).getByLabelText(/Stop showing the story after/), { target: { value: '2099-01-31' } });
}

export async function openPreview(user: User) {
  await user.click(screen.getByRole('button', { name: /Preview and publish/ }));
}
