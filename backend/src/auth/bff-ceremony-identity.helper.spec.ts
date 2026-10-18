import {
  PrismaCeremonyIdentityDirectory,
  SupabaseCeremonyIdentityAdmin,
} from './bff-ceremony-identity.helper';

const USER = '20000000-0000-4000-8000-000000000001';
const row = (over: Record<string, unknown> = {}) => ({
  id: USER,
  email: 'Teacher@School.Example',
  email_confirmed_at: new Date('2026-09-01T08:00:00.000Z'),
  raw_app_meta_data: { invitation_id: 'inv-1', provider: 'email' },
  ...over,
});

describe('INV-SEC-030 private identity directory', () => {
  const queryRaw = jest.fn();
  const findUnique = jest.fn();
  const directory = new PrismaCeremonyIdentityDirectory({
    $queryRaw: queryRaw,
    profiles: { findUnique },
  } as never);
  beforeEach(() => {
    queryRaw.mockReset();
    findUnique.mockReset();
    findUnique.mockResolvedValue({ status: 'active' });
  });
  const sql = () => {
    const query = queryRaw.mock.calls[0][0] as {
      strings: string[];
      values: unknown[];
    };
    return { text: query.strings.join('?'), values: query.values };
  };

  it('resolves exactly one eligible account with a minimal typed view', async () => {
    queryRaw.mockResolvedValue([row()]);
    await expect(
      directory.findByEmail('teacher@school.example'),
    ).resolves.toEqual({
      id: USER,
      email: 'teacher@school.example',
      emailConfirmedAt: new Date('2026-09-01T08:00:00.000Z'),
      invitationMarker: 'inv-1',
      profileStatus: 'active',
    });
    expect(findUnique).toHaveBeenCalledWith({
      where: { id: USER },
      select: { status: true },
    });
  });

  it('uses literal equality and only live, non-anonymous, non-SSO, un-banned rows', async () => {
    queryRaw.mockResolvedValue([row()]);
    await directory.findByEmail('a_b%c@school.example');
    const { text, values } = sql();
    expect(text).toContain('lower(email) = lower(');
    expect(text).not.toMatch(/ilike|like/i);
    expect(text).toContain('deleted_at IS NULL');
    expect(text).toContain('is_anonymous = false');
    expect(text).toContain('is_sso_user = false');
    expect(text).toContain('banned_until');
    expect(values).toEqual(['a_b%c@school.example']);
    queryRaw.mockClear();
    queryRaw.mockResolvedValue([row()]);
    await directory.findById(USER);
    expect(sql().text).toContain('WHERE id = ');
  });

  it('answers null for unknown, ambiguous, mailbox-less and disabled accounts alike', async () => {
    for (const rows of [
      [],
      [row(), row()],
      [row({ email: null })],
      [row({ email: '' })],
    ]) {
      queryRaw.mockResolvedValueOnce(rows);
      await expect(directory.findByEmail('x@y.example')).resolves.toBeNull();
    }
    for (const status of ['suspended', 'archived', 'disabled']) {
      queryRaw.mockResolvedValueOnce([row()]);
      findUnique.mockResolvedValueOnce({ status });
      await expect(directory.findById(USER)).resolves.toBeNull();
    }
  });

  it('keeps a locked or profile-less account eligible and ignores malformed provider fields', async () => {
    queryRaw.mockResolvedValueOnce([row()]);
    findUnique.mockResolvedValueOnce({ status: 'locked' });
    await expect(directory.findById(USER)).resolves.toMatchObject({
      profileStatus: 'locked',
    });
    queryRaw.mockResolvedValueOnce([row()]);
    findUnique.mockResolvedValueOnce(null);
    await expect(directory.findById(USER)).resolves.toMatchObject({
      profileStatus: null,
    });
    for (const meta of [null, 'text', [], { invitation_id: 7 }, {}]) {
      queryRaw.mockResolvedValueOnce([
        row({ raw_app_meta_data: meta, email_confirmed_at: 'yesterday' }),
      ]);
      await expect(directory.findById(USER)).resolves.toMatchObject({
        invitationMarker: null,
        emailConfirmedAt: null,
      });
    }
    queryRaw.mockResolvedValueOnce([
      row({ email_confirmed_at: new Date('x') }),
    ]);
    await expect(directory.findById(USER)).resolves.toMatchObject({
      emailConfirmedAt: null,
    });
  });
});

describe('INV-SEC-030 provider admin port', () => {
  const createUser = jest.fn();
  const updateUserById = jest.fn();
  const deleteUser = jest.fn();
  const admin = new SupabaseCeremonyIdentityAdmin({
    auth: { admin: { createUser, updateUserById, deleteUser } },
  } as never);
  beforeEach(() => {
    createUser.mockReset();
    updateUserById.mockReset();
    deleteUser.mockReset();
  });
  const input = {
    email: 'teacher@school.example',
    password: 'Str0ng!Passphrase#2026',
    confirmEmail: true,
    userMetadata: { full_name: 'A' },
    appMetadata: { invitation_id: 'inv-1' },
  };

  it('creates a confirmed user with server-only app metadata and omits an absent password', async () => {
    createUser.mockResolvedValue({ data: { user: { id: USER } }, error: null });
    await expect(admin.createUser(input)).resolves.toEqual({
      outcome: 'created',
      userId: USER,
    });
    expect(createUser).toHaveBeenCalledWith({
      email: 'teacher@school.example',
      password: 'Str0ng!Passphrase#2026',
      email_confirm: true,
      user_metadata: { full_name: 'A' },
      app_metadata: { invitation_id: 'inv-1' },
    });
    await admin.createUser({ ...input, password: null, confirmEmail: false });
    expect(createUser.mock.calls[1][0]).not.toHaveProperty('password');
    expect(createUser.mock.calls[1][0].email_confirm).toBe(false);
  });

  it.each([
    [{ code: 'email_exists', status: 422 }, 'exists'],
    [{ code: 'user_already_exists', status: 422 }, 'exists'],
    [{ code: 'weak_password', status: 422 }, 'rejected'],
    [{ status: 400 }, 'rejected'],
    [{ status: 500 }, 'unavailable'],
    [{ status: 401 }, 'unavailable'],
    [{}, 'unavailable'],
  ] as const)('maps provider error %j to %s', async (error, outcome) => {
    createUser.mockResolvedValue({ data: { user: null }, error });
    await expect(admin.createUser(input)).resolves.toEqual({ outcome });
  });

  it('never trusts a response without a user id and never throws', async () => {
    createUser.mockResolvedValueOnce({ data: { user: {} }, error: null });
    await expect(admin.createUser(input)).resolves.toEqual({
      outcome: 'unavailable',
    });
    createUser.mockRejectedValueOnce(new Error('socket hang up'));
    await expect(admin.createUser(input)).resolves.toEqual({
      outcome: 'unavailable',
    });
  });

  it('changes a password and confirms the mailbox only when asked', async () => {
    updateUserById.mockResolvedValue({ data: {}, error: null });
    await expect(admin.setPassword(USER, 'p', false)).resolves.toBe('ok');
    expect(updateUserById).toHaveBeenCalledWith(USER, { password: 'p' });
    await admin.setPassword(USER, 'p', true);
    expect(updateUserById).toHaveBeenLastCalledWith(USER, {
      password: 'p',
      email_confirm: true,
    });
  });

  it('proves "nothing changed" only for a validation refusal', async () => {
    for (const [error, outcome] of [
      [{ status: 422 }, 'rejected'],
      [{ status: 400 }, 'rejected'],
      [{ status: 404 }, 'unavailable'],
      [{ status: 500 }, 'unavailable'],
      [{}, 'unavailable'],
    ] as const) {
      updateUserById.mockResolvedValueOnce({ data: {}, error });
      await expect(admin.setPassword(USER, 'p', false)).resolves.toBe(outcome);
    }
    updateUserById.mockRejectedValueOnce(new Error('lost'));
    await expect(admin.setPassword(USER, 'p', false)).resolves.toBe(
      'unavailable',
    );
  });

  it('confirms a deletion only on an error-free acknowledgement', async () => {
    deleteUser.mockResolvedValueOnce({ error: null });
    await expect(admin.deleteUser(USER)).resolves.toBe(true);
    deleteUser.mockResolvedValueOnce({ error: { status: 500 } });
    await expect(admin.deleteUser(USER)).resolves.toBe(false);
    deleteUser.mockResolvedValueOnce(undefined);
    await expect(admin.deleteUser(USER)).resolves.toBe(false);
    deleteUser.mockRejectedValueOnce(new Error('lost'));
    await expect(admin.deleteUser(USER)).resolves.toBe(false);
  });
});
