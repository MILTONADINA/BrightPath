import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { expect, it, vi } from 'vitest';
import { backendApi } from '@/lib/api/backend-api-client';
import { registerStepUpHandler } from '@/lib/web-session/step-up-broker';
import RegistrationRulesPage from './RegistrationRulesPage';

vi.mock('@/lib/web-session/session-mode', async (actual) => ({
  ...(await actual<typeof import('@/lib/web-session/session-mode')>()),
  isBffSessionMode: () => true,
}));
vi.mock('@/lib/api/auth/web-session', async (actual) => ({
  ...(await actual<typeof import('@/lib/api/auth/web-session')>()),
  currentCsrfToken: () => 'test-token-1',
}));
vi.mock('@/pages/academic/enrolment/useActingSchool', () => ({
  useActingSchool: () => ({ organizationId: 'school', personId: 'holder' }),
}));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useIsOperationAdmitted: () => true,
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { tenant_id: 'tenant' } }),
}));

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
          ...reply,
          status: 403,
          data: { error: { code: 'SECURITY.STEP_UP.REQUIRED' } },
        });
      }
    }
    const items: object[] = [];
    return { ...reply, status: 200, data: { success: true, data: { items } } };
  };
  try {
    render(<RegistrationRulesPage />);
    fireEvent.change(await screen.findByLabelText('Effective date'), {
      target: { value: '2027-01-01' },
    });
    fireEvent.change(screen.getByLabelText('Load kind'), { target: { value: 'credits' } });
    fireEvent.change(screen.getByLabelText('Maximum load'), { target: { value: '20' } });
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: ' Checked ' } });
    const button = screen.getByRole('button', { name: 'Save draft' });
    act(() => {
      button.click();
      button.click();
    });
    await waitFor(() => expect(sent).toHaveLength(2));
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(confirm).toHaveBeenCalledWith('SCHOOL_DUTY');
    const intentId = sent[0].headers.get('Idempotency-Key');
    expect(intentId).toBeTruthy();
    for (const config of sent) {
      expect(config.url).toContain('/tertiary/registration-rules/registration_policy');
      expect(config.headers.get('Idempotency-Key')).toBe(intentId);
      expect(JSON.parse(String(config.data))).toEqual({
        schoolId: 'school',
        action: 'draft',
        baseVersion: 0,
        reason: 'Checked',
        effectiveFrom: '2027-01-01',
        limits: [{ kind: 'credits', limit: 20 }],
        intentId,
      });
    }
  } finally {
    unregister();
    backendApi.defaults.adapter = original;
  }
});

it('AC1 only offers the newest independent late draft and sends its reviewed version', async () => {
  const original = backendApi.defaults.adapter;
  const sent: InternalAxiosRequestConfig[] = [];
  backendApi.defaults.adapter = async (config) => {
    if (config.method === 'post') sent.push(config);
    const items = config.url?.endsWith('/late_transition_policy')
      ? [4, 3].map((version) => ({
          version,
          action: 'draft',
          ownDraft: false,
          reason: 'Late changes',
          transitionKinds: ['swap'],
          noticeRequired: true,
          refundRequired: false,
          effectiveFrom: '2027-01-01',
        }))
      : [];
    return {
      config,
      status: 200,
      statusText: '',
      headers: { 'content-type': 'application/json' },
      data: { success: true, data: { items } },
    };
  };
  try {
    render(<RegistrationRulesPage />);
    fireEvent.click(screen.getByRole('tab', { name: 'Late changes' }));
    const button = await screen.findByRole('button', { name: 'Publish version 4' });
    expect(screen.queryByRole('button', { name: 'Publish version 3' })).toBeNull();
    fireEvent.change(screen.getByLabelText('Publication reason'), { target: { value: 'Checked' } });
    act(() => {
      button.click();
      button.click();
    });
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0].url).toContain('/tertiary/registration-rules/late_transition_policy');
    expect(JSON.parse(String(sent[0].data))).toEqual({
      schoolId: 'school',
      baseVersion: 4,
      action: 'publish',
      reason: 'Checked',
      intentId: sent[0].headers.get('Idempotency-Key'),
    });
  } finally {
    backendApi.defaults.adapter = original;
  }
});
