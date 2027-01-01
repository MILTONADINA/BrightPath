import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { expect, it, vi } from 'vitest';
import { backendApi } from '@/lib/api/backend-api-client';
import { registerStepUpHandler } from '@/lib/web-session/step-up-broker';
import LmsGovernancePage from './LmsGovernancePage';

vi.mock('@/lib/web-session/session-mode', async (actual) => ({
  ...(await actual<typeof import('@/lib/web-session/session-mode')>()), isBffSessionMode: () => true,
}));
vi.mock('@/lib/api/auth/web-session', async (actual) => ({
  ...(await actual<typeof import('@/lib/api/auth/web-session')>()), currentCsrfToken: () => 'test-token-1',
}));
vi.mock('@/pages/academic/enrolment/useActingSchool', () => ({
  useActingSchool: () => ({ organizationId: 'school', personId: 'holder' }),
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { tenant_id: 'tenant' } }) }));

it('AC-D double send and factor challenge deliver one confirmed draft with the original intent', async () => {
  const original = backendApi.defaults.adapter;
  const confirm = vi.fn(async () => true);
  const unregister = registerStepUpHandler(confirm);
  const sent: InternalAxiosRequestConfig[] = [];
  backendApi.defaults.adapter = async (config) => {
    const reply = { config, statusText: '', headers: { 'content-type': 'application/json' } };
    if (config.method === 'post') {
      sent.push(config);
      if (sent.length === 1) {
        throw new AxiosError('403', 'ERR_BAD_REQUEST', config, null, {
          ...reply, status: 403, data: { error: { code: 'SECURITY.STEP_UP.REQUIRED' } },
        });
      }
    }
    const items = config.url?.endsWith('/sources') ? [{ id: 'source', version: 2, label: 'Assessment' }] : [];
    return { ...reply, status: 200, data: { success: true, data: { items } } };
  };
  try {
    render(<LmsGovernancePage />);
    fireEvent.click(await screen.findByLabelText('Assessment'));
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: ' Checked ' } });
    const button = screen.getByRole('button', { name: 'Save draft' });
    act(() => { button.click(); button.click(); });
    await waitFor(() => expect(sent).toHaveLength(2));
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(confirm).toHaveBeenCalledWith('SCHOOL_DUTY');
    const intentId = sent[0].headers.get('Idempotency-Key');
    expect(intentId).toBeTruthy();
    for (const config of sent) {
      expect(config.url).toContain('/lms/governance/lms_capability_profile/versions');
      expect(config.headers.get('Idempotency-Key')).toBe(intentId);
      expect(JSON.parse(String(config.data))).toEqual({
        schoolId: 'school', action: 'draft', baseVersion: 0, reason: 'Checked',
        sourceId: 'source', sourceVersion: 2, intentId,
      });
    }
  } finally {
    unregister();
    backendApi.defaults.adapter = original;
  }
});
