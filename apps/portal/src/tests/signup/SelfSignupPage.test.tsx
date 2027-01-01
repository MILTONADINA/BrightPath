import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { runAxe } from '@/tests/setup/axe-helper';
import { createSelfSignupClient } from '@/lib/api/self-signup/client';
import type { SignupProgress } from '@/lib/api/self-signup/contract';
import { deferred, fakeSignupPort } from '@/lib/api/self-signup/fixtures.test-helper';
import { SelfSignupPage } from '@/pages/signup/SelfSignupPage';
import { SignupApproverRequiredError } from '@/lib/api/self-signup/refusal';

afterEach(cleanup);
describe('self-signup journey', () => {
  it('prompts for another named approver only at the refused step and preserves its intent', async () => {
    const user = userEvent.setup();
    const client = fakeSignupPort({ stage: 'confirm_email' });
    client.confirm = vi.fn(async () => {
      throw new SignupApproverRequiredError();
    });
    const enter = vi.fn();
    const { container } = render(<SelfSignupPage client={client} onOpenSchool={enter} />);
    await user.type(
      await screen.findByRole('textbox', { name: 'Email confirmation code' }),
      '123456'
    );
    await user.click(screen.getByRole('button', { name: 'Confirm email' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Invite another person and name them as an approver'
    );
    expect(screen.getByRole('alert')).toHaveTextContent('You cannot approve your own work');
    expect(enter).not.toHaveBeenCalled();
    expect(client.createSchool).not.toHaveBeenCalled();
    expect(client.pay).not.toHaveBeenCalled();
    expect((await runAxe(container)).violations).toEqual([]);
    await user.click(screen.getByRole('button', { name: 'Confirm email' }));
    await waitFor(() => expect(client.confirm).toHaveBeenCalledTimes(2));
    expect(vi.mocked(client.confirm).mock.calls[0][1]).toBe(
      vi.mocked(client.confirm).mock.calls[1][1]
    );
  });
  it('drives the rendered journey through real BFF transport with exact school fields', async () => {
    const user = userEvent.setup();
    let stage = 'register';
    const transport = vi.fn<typeof fetch>(async (url, init) => {
      if (String(url).endsWith('/register')) stage = 'confirm_email';
      if (String(url).endsWith('/confirm')) stage = 'school_details';
      if (String(url).endsWith('/school')) stage = 'open';
      expect(init?.credentials).toBe('include');
      return new Response(JSON.stringify({ success: true, data: { stage } }), { status: 200 });
    });
    const client = createSelfSignupClient({
      paths: {
        resume: '/candidate/resume',
        register: '/candidate/register',
        confirm: '/candidate/confirm',
        createSchool: '/candidate/school',
        quote: '/candidate/quote',
        standing: '/candidate/standing',
        pay: '/candidate/pay',
        requestExport: '/candidate/export',
      },
      csrf: () => 'test-csrf-1',
      custodyRevision: () => 'custody-1',
      fetchImpl: transport,
    });
    render(<SelfSignupPage client={client} onOpenSchool={vi.fn()} />);
    await user.type(await screen.findByRole('textbox', { name: 'Email' }), 'owner@example.test');
    const passwordInput = document.querySelector('input[name="password"]');
    if (!(passwordInput instanceof HTMLInputElement)) throw new Error('Password input missing');
    await user.type(passwordInput, ['test', 'pass', '1'].join('-'));
    await user.click(screen.getByRole('button', { name: 'Register' }));
    await user.type(
      await screen.findByRole('textbox', { name: 'Email confirmation code' }),
      '123456'
    );
    await user.click(screen.getByRole('button', { name: 'Confirm email' }));
    await user.type(await screen.findByRole('textbox', { name: 'School name' }), 'School A');
    await user.type(screen.getByRole('textbox', { name: 'Country code' }), 'KE');
    await user.type(screen.getByRole('textbox', { name: 'Institution type' }), 'primary');
    await user.type(screen.getByRole('spinbutton', { name: 'Expected student count' }), '80');
    await user.click(screen.getByRole('button', { name: 'Open school' }));
    await screen.findByRole('heading', { name: 'Your school is open' });
    const schoolCall = transport.mock.calls.find(([url]) => String(url).endsWith('/school'));
    expect(schoolCall?.[0]).toBe('/api/v1/candidate/school');
    expect(JSON.parse(String(schoolCall?.[1]?.body))).toEqual({
      name: 'School A',
      country: 'KE',
      institutionType: 'primary',
      expectedStudents: 80,
    });
    expect(new Headers(schoolCall?.[1]?.headers).get('x-bp-csrf')).toBe('test-csrf-1');
  });
  it('registers, confirms, creates expected-count school and enters only after server readback', async () => {
    const user = userEvent.setup();
    const client = fakeSignupPort();
    let progress: SignupProgress = { stage: 'register' };
    client.resume = vi.fn(async () => progress);
    client.register = vi.fn(async () => {
      progress = { stage: 'confirm_email' };
      return progress;
    });
    client.confirm = vi.fn(async () => {
      progress = { stage: 'school_details' };
      return progress;
    });
    client.createSchool = vi.fn(async () => {
      progress = { stage: 'open' };
      return progress;
    });
    const enter = vi.fn();
    render(<SelfSignupPage client={client} onOpenSchool={enter} />);
    await screen.findByRole('heading', { name: 'Create your account' });
    await user.tab();
    expect(screen.getByRole('textbox', { name: 'Email' })).toHaveFocus();
    await user.keyboard('owner@example.test');
    await user.tab();
    await user.keyboard(['test', 'pass', '1'].join('-'));
    await user.tab();
    await user.keyboard('{Enter}');
    await screen.findByRole('heading', { name: 'Confirm your email' });
    expect(client.register).toHaveBeenCalledWith(
      { email: 'owner@example.test', password: ['test', 'pass', '1'].join('-') },
      expect.any(String)
    );
    await user.tab();
    expect(screen.getByRole('textbox', { name: 'Email confirmation code' })).toHaveFocus();
    await user.keyboard('123456{Enter}');
    await screen.findByRole('heading', { name: 'Add your school' });
    await user.tab();
    await user.keyboard('Practice School');
    await user.tab();
    await user.keyboard('KE');
    await user.tab();
    await user.keyboard('primary');
    await user.tab();
    await user.keyboard('80{Enter}');
    await screen.findByRole('heading', { name: 'Your school is open' });
    expect(client.confirm).toHaveBeenCalledWith({ code: '123456' }, expect.any(String));
    expect(client.createSchool).toHaveBeenCalledWith(
      { name: 'Practice School', country: 'KE', institutionType: 'primary', expectedStudents: 80 },
      expect.any(String)
    );
    expect(enter).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Enter school' }));
    expect(enter).toHaveBeenCalledOnce();
    expect(client.pay).not.toHaveBeenCalled();
    expect(client.resume).toHaveBeenCalledTimes(4);
  });
  it.each<SignupProgress['stage']>([
    'register',
    'confirm_email',
    'school_details',
    'opening',
    'open',
  ])('%s screen has axe and keyboard accessible controls', async (stage) => {
    const user = userEvent.setup();
    const { container } = render(
      <SelfSignupPage client={fakeSignupPort({ stage })} onOpenSchool={vi.fn()} />
    );
    await screen.findByRole('heading', { level: 1 });
    expect((await runAxe(container)).violations).toEqual([]);
    if (stage === 'register' || stage === 'confirm_email' || stage === 'school_details') {
      await user.tab();
      expect(screen.getAllByRole('textbox')[0]).toHaveFocus();
    } else {
      await user.tab();
      expect(screen.getAllByRole('button')[0]).toHaveFocus();
    }
  });
  it('resumes server-held school fields without requesting school business access', async () => {
    const client = fakeSignupPort({
      stage: 'school_details',
      school: {
        name: 'Saved school',
        country: 'UG',
        institutionType: 'primary',
        expectedStudents: 42,
      },
    });
    render(<SelfSignupPage client={client} onOpenSchool={vi.fn()} />);
    expect(await screen.findByRole('textbox', { name: 'School name' })).toHaveValue('Saved school');
    expect(screen.getByRole('spinbutton', { name: 'Expected student count' })).toHaveValue(42);
    expect(client.standing).not.toHaveBeenCalled();
    expect(client.register).not.toHaveBeenCalled();
  });
  it('503 remains unavailable, never implies pending school or exposes raw server details', async () => {
    const client = fakeSignupPort();
    client.resume = vi.fn(async () => {
      throw new Error('503 protected server details');
    });
    const { container } = render(<SelfSignupPage client={client} onOpenSchool={vi.fn()} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Signup could not be confirmed');
    expect(screen.queryByText(/protected server details/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Enter school' })).not.toBeInTheDocument();
    expect((await runAxe(container)).violations).toEqual([]);
  });
  it('lost mutation result preserves the stage and retries the same intent, not a second signup', async () => {
    const user = userEvent.setup();
    const client = fakeSignupPort({ stage: 'confirm_email' });
    client.confirm = vi.fn(async () => {
      throw new Error('Network lost');
    });
    render(<SelfSignupPage client={client} onOpenSchool={vi.fn()} />);
    await user.type(
      await screen.findByRole('textbox', { name: 'Email confirmation code' }),
      '123456'
    );
    await user.click(screen.getByRole('button', { name: 'Confirm email' }));
    await screen.findByRole('alert');
    await user.click(screen.getByRole('button', { name: 'Confirm email' }));
    await waitFor(() => expect(client.confirm).toHaveBeenCalledTimes(2));
    expect(vi.mocked(client.confirm).mock.calls[0][1]).toBe(
      vi.mocked(client.confirm).mock.calls[1][1]
    );
    expect(screen.queryByText('Your school is open')).not.toBeInTheDocument();
  });
  it('ignores an earlier owner resume that completes after the client changes', async () => {
    const pending = deferred<SignupProgress>();
    const old = fakeSignupPort();
    old.resume = vi.fn(() => pending.promise);
    const { rerender } = render(<SelfSignupPage client={old} onOpenSchool={vi.fn()} />);
    rerender(
      <SelfSignupPage client={fakeSignupPort({ stage: 'confirm_email' })} onOpenSchool={vi.fn()} />
    );
    await screen.findByRole('heading', { name: 'Confirm your email' });
    await act(async () => {
      pending.resolve({ stage: 'open' });
    });
    expect(screen.queryByText('Your school is open')).not.toBeInTheDocument();
  });
});
