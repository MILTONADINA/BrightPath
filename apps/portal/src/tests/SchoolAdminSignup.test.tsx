import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import SchoolAdminSignup from '../pages/SchoolAdminSignup';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const createTestQueryClient = () => new QueryClient({
    defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false },
    },
});

vi.mock('@/lib/auth/supabase-client', () => ({
    supabase: {
        auth: {
            signUp: vi.fn(),
            signInWithPassword: vi.fn(),
            signInWithOAuth: vi.fn(),
            getSession: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
        },
    },
}));

vi.mock('@/contexts/AuthContext', () => ({
    useAuth: () => ({
        user: null,
        isLoading: false,
        profile: null,
        roles: [],
        refreshUserData: vi.fn(),
    }),
}));

vi.mock('react-router-dom', async () => {
    const actual = await vi.importActual('react-router-dom');
    return { ...actual, useNavigate: () => vi.fn() };
});

const renderSignup = () => {
    const qc = createTestQueryClient();
    return render(
        <QueryClientProvider client={qc}>
            <BrowserRouter>
                <SchoolAdminSignup />
            </BrowserRouter>
        </QueryClientProvider>
    );
};

describe('SchoolAdminSignup — Single Screen', () => {
    // BP-TENANT-PROVISION-001: these assertions pin the legacy form, which renders only with the BFF disabled.
    beforeEach(() => { vi.clearAllMocks(); vi.stubEnv('VITE_BFF_WEB_SESSION', 'false'); });
    afterEach(() => { vi.unstubAllEnvs(); });

    it('renders the signup form with all required fields', () => {
        renderSignup();
        // Should have the key form elements
        expect(screen.getByText(/welcome to brightpath/i)).toBeDefined();
        expect(screen.getByText(/create my school/i)).toBeDefined();
    });

    it('shows setup type selection (standalone vs group)', () => {
        renderSignup();
        expect(screen.getByText(/a single school/i)).toBeDefined();
        expect(screen.getByText(/a group of schools/i)).toBeDefined();
    });

    it('has social login options', () => {
        renderSignup();
        expect(screen.getByText(/google/i)).toBeDefined();
    });

    it('has sign in link for existing users', () => {
        renderSignup();
        expect(screen.getByText(/already have an account/i)).toBeDefined();
    });
});
