import {
  evaluateBroadcastPolicy,
  evaluateParentMessagePolicy,
  CommPolicyFlags,
} from './communication-policy';

const allOn: CommPolicyFlags = {
  parents_can_message_teachers: true,
  parents_can_message_principal: true,
  teachers_can_message_parents: true,
  require_mass_message_approval: false,
  allow_cross_department: true,
  principal_can_broadcast: true,
  hod_can_broadcast_department: true,
};

describe('evaluateBroadcastPolicy', () => {
  it('allows an admin to broadcast anything when nothing is restricted', () => {
    expect(evaluateBroadcastPolicy(allOn, ['admin'], 'all')).toEqual({
      decision: 'allow',
    });
  });

  it('denies a principal when principal_can_broadcast is off', () => {
    const f = { ...allOn, principal_can_broadcast: false };
    expect(evaluateBroadcastPolicy(f, ['principal'], 'all_teachers')).toEqual({
      decision: 'deny',
      reason: 'Principal broadcasting is disabled by policy',
    });
  });

  it('admin override: principal_can_broadcast off does not block an owner', () => {
    const f = { ...allOn, principal_can_broadcast: false };
    expect(
      evaluateBroadcastPolicy(f, ['owner', 'principal'], 'all_teachers'),
    ).toEqual({ decision: 'allow' });
  });

  it('denies an HOD when hod_can_broadcast_department is off', () => {
    const f = { ...allOn, hod_can_broadcast_department: false };
    expect(evaluateBroadcastPolicy(f, ['hod'], 'all_teachers').decision).toBe(
      'deny',
    );
  });

  it('denies an HOD tenant-wide blast when cross-department is off', () => {
    const f = { ...allOn, allow_cross_department: false };
    expect(evaluateBroadcastPolicy(f, ['hod'], 'all_staff')).toEqual({
      decision: 'deny',
      reason: 'Cross-department broadcasting is disabled by policy',
    });
  });

  it('allows an HOD a scoped audience even when cross-department is off', () => {
    const f = { ...allOn, allow_cross_department: false };
    expect(evaluateBroadcastPolicy(f, ['hod'], 'all_teachers').decision).toBe(
      'allow',
    );
  });

  it('denies a teacher reaching parents when teachers_can_message_parents is off', () => {
    const f = { ...allOn, teachers_can_message_parents: false };
    expect(
      evaluateBroadcastPolicy(f, ['teacher'], 'all_parents').decision,
    ).toBe('deny');
  });

  it('lets an approver (admin) send a mass message when approval is required', () => {
    const f = { ...allOn, require_mass_message_approval: true };
    expect(evaluateBroadcastPolicy(f, ['admin'], 'all_parents').decision).toBe(
      'allow',
    );
  });

  it('lets a principal (approver) send a mass message when approval is required', () => {
    const f = { ...allOn, require_mass_message_approval: true };
    expect(
      evaluateBroadcastPolicy(f, ['principal'], 'all_parents').decision,
    ).toBe('allow');
  });

  it('blocks a non-approver mass send when approval is required', () => {
    const f = { ...allOn, require_mass_message_approval: true };
    expect(evaluateBroadcastPolicy(f, ['exam_officer'], 'all_parents')).toEqual(
      {
        decision: 'deny',
        reason:
          'Mass messages require administrator approval — ask an admin to send this broadcast',
      },
    );
  });

  it('does not require approval for a non-mass (literal role) audience', () => {
    const f = { ...allOn, require_mass_message_approval: true };
    expect(evaluateBroadcastPolicy(f, ['exam_officer'], 'nurse').decision).toBe(
      'allow',
    );
  });
});

describe('evaluateParentMessagePolicy', () => {
  it('allows when at least one parent channel is enabled', () => {
    expect(evaluateParentMessagePolicy(allOn)).toEqual({ allowed: true });
    expect(
      evaluateParentMessagePolicy({
        ...allOn,
        parents_can_message_teachers: false,
      }),
    ).toEqual({ allowed: true });
  });

  it('denies when both parent channels are disabled', () => {
    const f = {
      ...allOn,
      parents_can_message_teachers: false,
      parents_can_message_principal: false,
    };
    expect(evaluateParentMessagePolicy(f)).toEqual({
      allowed: false,
      reason: 'Parent-to-school messaging is disabled by policy',
    });
  });
});
