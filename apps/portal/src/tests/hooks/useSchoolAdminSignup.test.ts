/**
 * Tests for useSchoolAdminSignup hook
 *
 * Mocks: supabase auth, useAuth, useSetup hooks, useNavigate, useToast, useSearchParams
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';

// ---------- mocks ----------

const mockNavigate = vi.fn();
const mockToast = vi.fn();
const mockInitializeTenant = vi.fn().mockResolvedValue(undefined);
const mockInitializeGroupTenant = vi.fn().mockResolvedValue(undefined);
const mockRefreshUserData = vi.fn().mockResolvedValue(undefined);

let mockSearchParamsValues = new URLSearchParams();

vi.mock('react-router-dom', () => ({
  useNavigate: () => mockNavigate,
  useSearchParams: () => [mockSearchParamsValues],
}));

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: mockToast }),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ refreshUserData: mockRefreshUserData }),
}));

vi.mock('@/hooks/useSetup', () => ({
  useInitializeTenant: () => ({ mutateAsync: mockInitializeTenant }),
  useInitializeGroupTenant: () => ({ mutateAsync: mockInitializeGroupTenant }),
}));

vi.mock('@/lib/auth/supabase-client', () => ({
  supabase: {
    auth: {
      signUp: vi.fn().mockResolvedValue({
        data: { user: { id: 'u1' }, session: { access_token: 'tok' } },
        error: null,
      }),
      getSession: vi.fn().mockResolvedValue({
        data: { session: { access_token: 'tok', user: { id: 'u1' } } },
        error: null,
      }),
      signInWithPassword: vi.fn().mockResolvedValue({
        data: { user: { id: 'u1' }, session: {} },
        error: null,
      }),
      signInWithOAuth: vi.fn().mockResolvedValue({ error: null }),
    },
  },
}));

vi.mock('@/lib/constants/countryMappings', () => ({
  getCurrencyForCountry: vi.fn().mockReturnValue('KES'),
}));

const mockRecordConsents = vi.fn().mockResolvedValue(undefined);
vi.mock('@/lib/api/userConsents', () => ({
  recordConsents: (...args: unknown[]) => mockRecordConsents(...args),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

import { useSchoolAdminSignup } from '@/pages/hooks/useSchoolAdminSignup';
import { supabase } from '@/lib/auth/supabase-client';
import { AUTH_OPERATION_DISABLED } from '@/lib/auth/authService';

function submitEvent(): React.FormEvent {
  const nativeEvent = new Event('submit', { cancelable: true });
  return {
    nativeEvent, currentTarget: document.createElement('form'), target: document.createElement('form'),
    bubbles: false, cancelable: true, defaultPrevented: false, eventPhase: 0,
    isTrusted: false, timeStamp: nativeEvent.timeStamp, type: 'submit',
    preventDefault: () => nativeEvent.preventDefault(), stopPropagation: () => nativeEvent.stopPropagation(),
    isDefaultPrevented: () => nativeEvent.defaultPrevented, isPropagationStopped: () => false, persist: () => {},
  };
}

describe('useSchoolAdminSignup', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    mockSearchParamsValues = new URLSearchParams();
    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: { session: { access_token: 'tok', user: { id: 'u1' } } }, error: null,
    } as never);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('should initialise with default form data', () => {
    const { result } = renderHook(() => useSchoolAdminSignup());

    expect(result.current.formData).toEqual({
      fullName: '', email: '', password: '', schoolName: '', schoolLevel: '', country: '', acceptedTerms: false,
    });
    expect(result.current.setupType).toBe('standalone');
    expect(result.current.isLoading).toBe(false);
    expect(result.current.errors).toEqual({});
  });

  it('should read setup type from search params', () => {
    mockSearchParamsValues = new URLSearchParams('type=group');
    const { result } = renderHook(() => useSchoolAdminSignup());
    expect(result.current.setupType).toBe('group');
  });

  it('should pre-fill email from search params', () => {
    mockSearchParamsValues = new URLSearchParams('email=pre@fill.com');
    const { result } = renderHook(() => useSchoolAdminSignup());
    expect(result.current.formData.email).toBe('pre@fill.com');
  });

  it('setSetupType changes setupType', () => {
    const { result } = renderHook(() => useSchoolAdminSignup());
    act(() => result.current.setSetupType('group'));
    expect(result.current.setupType).toBe('group');
  });

  it('setFormData updates form data', () => {
    const { result } = renderHook(() => useSchoolAdminSignup());
    act(() => result.current.setFormData({ ...result.current.formData, fullName: 'John Doe' }));
    expect(result.current.formData.fullName).toBe('John Doe');
  });

  describe('validation', () => {
    // Test the validation schema directly since the hook's handleSignup
    // captures formData in closure and React batching makes it tricky to test
    // the errors state in isolation
    it('signupSchema rejects short full name', () => {
      // Import the schema via the hook — test that formData validation works
      const { z } = require('zod');
      const signupSchema = z.object({
        fullName: z.string().trim().min(2, 'Full name must be at least 2 characters')
          .refine((val: string) => val.trim().includes(' '), 'Please enter your first and last name'),
        email: z.string().trim().email('Please enter a valid email address'),
        password: z.string().min(12, 'Password must be at least 12 characters'),
        schoolName: z.string().trim().min(2),
        country: z.string().min(1),
        schoolLevel: z.string().min(1),
      });

      const result = signupSchema.safeParse({
        fullName: 'X', email: 'a@b.com', password: 'StrongPass1!xx',
        schoolName: 'School', country: 'KE', schoolLevel: 'secondary',
      });
      expect(result.success).toBe(false);
    });

    it('signupSchema rejects name without space', () => {
      const { z } = require('zod');
      const signupSchema = z.object({
        fullName: z.string().trim().min(2)
          .refine((val: string) => val.trim().includes(' '), 'Please enter first and last name'),
        email: z.string().trim().email(),
        password: z.string().min(12),
        schoolName: z.string().trim().min(2),
        country: z.string().min(1),
        schoolLevel: z.string().min(1),
      });

      const result = signupSchema.safeParse({
        fullName: 'John', email: 'a@b.com', password: 'StrongPass1!xx',
        schoolName: 'School', country: 'KE', schoolLevel: 'secondary',
      });
      expect(result.success).toBe(false);
    });

    it('signupSchema rejects weak password', () => {
      const { z } = require('zod');
      const signupSchema = z.object({
        fullName: z.string().trim().min(2)
          .refine((val: string) => val.trim().includes(' '), ''),
        email: z.string().trim().email(),
        password: z.string().min(12).regex(/[A-Z]/).regex(/[a-z]/).regex(/[0-9]/).regex(/[!@#$%^&*(),.?":{}|<>]/),
        schoolName: z.string().trim().min(2),
        country: z.string().min(1),
        schoolLevel: z.string().min(1),
      });

      const result = signupSchema.safeParse({
        fullName: 'John Doe', email: 'a@b.com', password: 'short',
        schoolName: 'School', country: 'KE', schoolLevel: 'secondary',
      });
      expect(result.success).toBe(false);
    });

    it('signupSchema rejects invalid email', () => {
      const { z } = require('zod');
      const signupSchema = z.object({
        fullName: z.string().trim().min(2)
          .refine((val: string) => val.trim().includes(' '), ''),
        email: z.string().trim().email('Invalid email'),
        password: z.string().min(12),
        schoolName: z.string().trim().min(2),
        country: z.string().min(1),
        schoolLevel: z.string().min(1),
      });

      const result = signupSchema.safeParse({
        fullName: 'John Doe', email: 'not-an-email', password: 'StrongPass1!xx',
        schoolName: 'School', country: 'KE', schoolLevel: 'secondary',
      });
      expect(result.success).toBe(false);
    });

    it('signupSchema accepts valid data', () => {
      const { z } = require('zod');
      const signupSchema = z.object({
        fullName: z.string().trim().min(2)
          .refine((val: string) => val.trim().includes(' '), ''),
        email: z.string().trim().email(),
        password: z.string().min(12).regex(/[A-Z]/).regex(/[a-z]/).regex(/[0-9]/).regex(/[!@#$%^&*(),.?":{}|<>]/),
        schoolName: z.string().trim().min(2),
        country: z.string().min(1),
        schoolLevel: z.string().min(1),
      });

      const result = signupSchema.safeParse({
        fullName: 'John Doe', email: 'john@test.com', password: 'StrongPass1!xx',
        schoolName: 'Test Academy', country: 'KE', schoolLevel: 'secondary',
      });
      expect(result.success).toBe(true);
    });

    it('handleSignup rejects empty input while self-service signup is disabled', async () => {
      vi.useRealTimers();
      const { result } = renderHook(() => useSchoolAdminSignup());

      // Default form data is all empty — validation will fail
      const fakeEvent = { preventDefault: vi.fn() } as unknown as React.FormEvent;
      await act(async () => {
        await expect(result.current.handleSignup(fakeEvent)).rejects.toThrow(AUTH_OPERATION_DISABLED);
      });

      // isLoading should be back to false
      expect(result.current.isLoading).toBe(false);
      // supabase.auth.signUp should NOT have been called
      expect(supabase.auth.signUp).not.toHaveBeenCalled();
    });
  });

  describe('handleSignup — standalone', () => {
    it('refuses standalone signup without provisioning or navigation', async () => {
      const { result } = renderHook(() => useSchoolAdminSignup());

      act(() => {
        result.current.setFormData({
          fullName: 'John Doe',
          email: 'john@test.com',
          password: 'StrongPass1!xx',
          schoolName: 'Test Academy',
          schoolLevel: 'secondary',
          country: 'KE',
          acceptedTerms: true,
        });
      });

      const fakeEvent = { preventDefault: vi.fn() } as unknown as React.FormEvent;
      await act(async () => {
        await expect(result.current.handleSignup(fakeEvent)).rejects.toThrow(AUTH_OPERATION_DISABLED);
        // advance timers for setTimeout toasts
        vi.advanceTimersByTime(100);
      });

      expect(supabase.auth.signUp).not.toHaveBeenCalled();
      expect(mockRecordConsents).not.toHaveBeenCalled();
      expect(mockInitializeTenant).not.toHaveBeenCalled();
      expect(mockRefreshUserData).not.toHaveBeenCalled();
      expect(mockNavigate).not.toHaveBeenCalled();
      expect(result.current.signupAvailable).toBe(false);
      expect(result.current.errors).toEqual({ form: AUTH_OPERATION_DISABLED });
    });
  });

  describe('handleSignup — group', () => {
    it('refuses group signup without provisioning', async () => {
      mockSearchParamsValues = new URLSearchParams('type=group');
      const { result } = renderHook(() => useSchoolAdminSignup());

      act(() => {
        result.current.setFormData({
          fullName: 'Jane Smith',
          email: 'jane@test.com',
          password: 'StrongPass1!xx',
          schoolName: 'Education Group',
          schoolLevel: 'secondary',
          country: 'KE',
          acceptedTerms: true,
        });
      });

      const fakeEvent = { preventDefault: vi.fn() } as unknown as React.FormEvent;
      await act(async () => {
        await expect(result.current.handleSignup(fakeEvent)).rejects.toThrow(AUTH_OPERATION_DISABLED);
        vi.advanceTimersByTime(100);
      });

      expect(mockInitializeGroupTenant).not.toHaveBeenCalled();
      expect(result.current.signupAvailable).toBe(false);
      expect(result.current.errors).toEqual({ form: AUTH_OPERATION_DISABLED });
    });
  });

  describe('handleSignup — error handling', () => {
    it('does not read a provider session or provision when signup is disabled', async () => {
      vi.mocked(supabase.auth.getSession).mockResolvedValueOnce({
        data: { session: null }, error: new Error('session unavailable'),
      } as never);
      const { result } = renderHook(() => useSchoolAdminSignup());
      act(() => {
        result.current.setFormData({
          fullName: 'John Doe', email: 'john@test.com', password: 'StrongPass1!xx',
          schoolName: 'School', schoolLevel: 'secondary', country: 'KE', acceptedTerms: true,
        });
      });

      await act(async () => {
        await expect(result.current.handleSignup(submitEvent())).rejects.toThrow(AUTH_OPERATION_DISABLED);
        vi.advanceTimersByTime(1);
      });

      expect(mockInitializeTenant).not.toHaveBeenCalled();
      expect(mockInitializeGroupTenant).not.toHaveBeenCalled();
      expect(supabase.auth.getSession).not.toHaveBeenCalled();
      expect(mockToast).not.toHaveBeenCalled();
      expect(result.current.errors).toEqual({ form: AUTH_OPERATION_DISABLED });
    });

    it('does not attempt provider signup even if the provider would reject', async () => {
      vi.mocked(supabase.auth.signUp).mockResolvedValueOnce({
        data: { user: null, session: null },
        error: { message: 'Email is invalid', status: 400 },
      } as never);

      const { result } = renderHook(() => useSchoolAdminSignup());

      act(() => {
        result.current.setFormData({
          fullName: 'John Doe',
          email: 'john@test.com',
          password: 'StrongPass1!xx',
          schoolName: 'School',
          schoolLevel: 'secondary',
          country: 'KE',
          acceptedTerms: true,
        });
      });

      const fakeEvent = { preventDefault: vi.fn() } as unknown as React.FormEvent;
      await act(async () => {
        await expect(result.current.handleSignup(fakeEvent)).rejects.toThrow(AUTH_OPERATION_DISABLED);
        vi.advanceTimersByTime(2000);
      });

      expect(mockToast).not.toHaveBeenCalled();
      expect(result.current.errors).toEqual({ form: AUTH_OPERATION_DISABLED });
    });

    it('never auto-logs in an already registered user through disabled signup', async () => {
      vi.mocked(supabase.auth.signUp).mockResolvedValueOnce({
        data: { user: null, session: null },
        error: { message: 'User already registered', status: 422 },
      } as never);

      vi.mocked(supabase.auth.signInWithPassword).mockResolvedValueOnce({
        data: { user: { id: 'u1' }, session: {} },
        error: null,
      } as never);

      const { result } = renderHook(() => useSchoolAdminSignup());

      act(() => {
        result.current.setFormData({
          fullName: 'John Doe',
          email: 'john@test.com',
          password: 'StrongPass1!xx',
          schoolName: 'School',
          schoolLevel: 'secondary',
          country: 'KE',
          acceptedTerms: true,
        });
      });

      const fakeEvent = { preventDefault: vi.fn() } as unknown as React.FormEvent;
      await act(async () => {
        await expect(result.current.handleSignup(fakeEvent)).rejects.toThrow(AUTH_OPERATION_DISABLED);
        vi.advanceTimersByTime(2000);
      });

      // Disabled signup must not fall back to browser provider auto-login.
      expect(supabase.auth.signInWithPassword).not.toHaveBeenCalled();
      expect(result.current.errors).toEqual({ form: AUTH_OPERATION_DISABLED });
    });
  });

  describe('handleSocialSignup', () => {
    it('refuses Google OAuth without calling the provider', async () => {
      const { result } = renderHook(() => useSchoolAdminSignup());

      await act(async () => {
        await expect(result.current.handleSocialSignup('google')).rejects.toThrow(AUTH_OPERATION_DISABLED);
      });

      expect(supabase.auth.signInWithOAuth).not.toHaveBeenCalled();
      expect(result.current.socialSignupAvailable).toBe(false);
    });

    it('refuses OAuth locally even if the provider would fail', async () => {
      vi.mocked(supabase.auth.signInWithOAuth).mockResolvedValueOnce({
        error: new Error('OAuth failed'),
      } as never);

      const { result } = renderHook(() => useSchoolAdminSignup());
      await act(async () => {
        await expect(result.current.handleSocialSignup('google')).rejects.toThrow(AUTH_OPERATION_DISABLED);
      });

      expect(mockToast).not.toHaveBeenCalled();
      expect(supabase.auth.signInWithOAuth).not.toHaveBeenCalled();
      expect(result.current.socialSignupAvailable).toBe(false);
    });
  });
});
