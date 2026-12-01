/**
 * BP-ACADEMIC-LEVEL-001 (FR-012) and BP-ACADEMIC-SUBJECT-001 (FR-013): the
 * level structure and subject screens read the backend's real wire shapes
 * (backend/openapi.json): every success body is the `{ success, data }`
 * envelope and every refusal is the canonical `{ error: { code } }` envelope,
 * so the release-admission refusal shows the disabled state. The subject
 * screen creates a subject with POST /academic/subject-versions.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement } from 'react';

const ORG = '70000000-0000-4000-8000-000000000024';
const VARIANT = '70000000-0000-4000-8000-0000000000aa';
const mockGet = vi.fn();
const mockPost = vi.fn();
vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => ORG }),
}));

import LevelStructuresPage from './LevelStructuresPage';
import SubjectVersionsPage from './SubjectVersionsPage';

const envelope = <T,>(data: T) => ({ data: { success: true, data } });
const VIEW = {
  organization_id: ORG,
  institution_type: 'secondary',
  jurisdiction: { status: 'not_configured', country_code: null, matrix_version: null, rights_deadline_policy_ref: null, retention_policy_ref: null },
  variants: [{ id: VARIANT, kind: 'curriculum', code: 'SCH', name: 'School variant', version: '1', availability: 'available' }],
  variants_truncated: false,
};
const PAGE_META = { nextCursor: null, complete: true };
const disabled = {
  response: {
    status: 404,
    data: { success: false, data: null, error: { code: 'RELEASE.OPERATION.DISABLED', message: 'Not enabled' } },
    headers: {},
  },
};

function renderScreen(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe('BP-ACADEMIC-LEVEL-001 / BP-ACADEMIC-SUBJECT-001 wire shapes', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
  });

  it('BP-ACADEMIC-LEVEL-001: the level structure versions are read from the { success, data } envelope', async () => {
    const structure = {
      id: '71000000-0000-4000-8000-000000000001',
      organization_id: ORG,
      institution_type: 'secondary',
      schema_variant_id: VARIANT,
      version_no: 1,
      status: 'current',
      effective_from: '2026-11-01',
      effective_to: null,
      prior_version_id: null,
      levels: [{ id: '72000000-0000-4000-8000-000000000001', code: 'G7', name: 'Grade 7', ordinal: 1 }],
    };
    mockGet.mockImplementation((url: string) =>
      Promise.resolve(url === '/settings/locale-policy' ? envelope(VIEW) : envelope({ data: [structure], meta: PAGE_META })),
    );
    renderScreen(<LevelStructuresPage />);
    expect(await screen.findByRole('heading', { name: 'Version 1 — In force' })).toBeInTheDocument();
    expect(screen.getByText('G7 — Grade 7')).toBeInTheDocument();
  });

  it('BP-ACADEMIC-LEVEL-001: the canonical RELEASE.OPERATION.DISABLED refusal shows the disabled state', async () => {
    mockGet.mockRejectedValue(disabled);
    renderScreen(<LevelStructuresPage />);
    expect((await screen.findAllByText('This setting is not available for your school yet.')).length).toBeGreaterThan(0);
  });

  it('BP-ACADEMIC-SUBJECT-001: the canonical RELEASE.OPERATION.DISABLED refusal shows the disabled state', async () => {
    mockGet.mockRejectedValue(disabled);
    renderScreen(<SubjectVersionsPage />);
    expect(await screen.findByText('This setting is not available for your school yet.')).toBeInTheDocument();
  });

  it('BP-ACADEMIC-SUBJECT-001: creates a subject from an admitted variant with Idempotency-Key equal to intent_id', async () => {
    const user = userEvent.setup();
    mockGet.mockImplementation((url: string) =>
      Promise.resolve(url === '/settings/locale-policy' ? envelope(VIEW) : envelope({ data: [], meta: PAGE_META })),
    );
    mockPost.mockResolvedValue(
      envelope({
        id: '73000000-0000-4000-8000-000000000001',
        subject_key: '73000000-0000-4000-8000-0000000000aa',
        organization_id: ORG,
        code: 'MATH',
        name: 'Mathematics',
        curriculum_version: '2026',
        schema_variant_id: VARIANT,
        status: 'active',
        version_no: 1,
        prior_version_id: null,
      }),
    );
    renderScreen(<SubjectVersionsPage />);
    expect(await screen.findByText('No subjects yet.')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Subject code'), 'MATH');
    await user.type(screen.getByLabelText('Subject name'), 'Mathematics');
    await user.type(screen.getByLabelText('Curriculum version'), '2026');
    await user.type(screen.getByLabelText('Effective from (YYYY-MM-DD)'), '2026-01-01');
    await user.click(screen.getByLabelText('Adopted variant'));
    await user.click(await screen.findByRole('option', { name: 'School variant (version 1)' }));
    await user.click(screen.getByRole('button', { name: 'Create subject' }));
    expect(await screen.findByText('Subject MATH created as version 1.')).toBeInTheDocument();
    const [url, body, config] = mockPost.mock.calls[0];
    expect(url).toBe('/academic/subject-versions');
    expect(body).toEqual({
      intent_id: expect.stringMatching(/^lp-[0-9a-f-]{36}$/),
      organization_id: ORG,
      code: 'MATH',
      name: 'Mathematics',
      curriculum_version: '2026',
      schema_variant_id: VARIANT,
      effective_from: '2026-01-01',
    });
    expect(config).toEqual({ headers: { 'Idempotency-Key': body.intent_id } });
  });
});
