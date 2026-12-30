import { createBffSessionClient } from '../src/lib/web-session/bff-session-client';
import { browserStore } from '../src/lib/auth/durable-auth-storage';
import { purgeLocalPrivateState } from '../src/lib/web-session/local-private-state';
import { getConfig, updateConfig } from '../src/lib/config';

updateConfig({ api: { ...getConfig().api, timeout: 5000 } });

const client = createBffSessionClient({
  purge: (reason, ownerUserId) => purgeLocalPrivateState({ reason, ownerUserId, queryClient: { clear() {} } }),
});

const attack = {
  client,
  seed() {
    const residue = JSON.stringify({ tenantId: 'tenant-a', studentId: 'student-a', admissionNumber: 'ADM-001' });
    for (const name of ['bulkImportJob', 'studentImportResume', 'rosterBatchResume',
      'supportSessionId', 'supportTargetName', 'supportExpiresAt', 'supportEndIntent'] as const) {
      browserStore.setItem(name, residue);
    }
    browserStore.userTours('principal-a').setItem(residue);
    browserStore.onboardingDraft('principal-a', 'teacher').setItem(residue);
    browserStore.refundIntent('payment-a', '1.00').setItem(residue);
    browserStore.attendanceIntent('session-a')?.setItem(residue);
    browserStore.exitIntent('item-a')?.setItem(residue);
    browserStore.examView('exam_periods')?.setItem(residue);
    browserStore.auditQueue().setItem(residue);
    browserStore.tour('guided-tour-completed').setItem(residue);
    browserStore.setItem('colorMode', 'dark');
    browserStore.setItem('accessibilityPreferences', '{"highContrast":true}');
  },
  dump() {
    return [localStorage, sessionStorage].flatMap((store) =>
      Object.keys(store).map((name) => `${name}=${store.getItem(name)}`)
    ).join('\n');
  },
};

declare global {
  interface Window { sessionAttack: typeof attack }
}
window.sessionAttack = attack;
