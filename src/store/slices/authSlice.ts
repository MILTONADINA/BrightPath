/**
 * Auth Slice
 * Redux state for authentication
 */

import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import type { User, Session } from '@supabase/supabase-js';

export interface AuthState {
    user: User | null;
    session: Session | null;
    loading: boolean;
    initialized: boolean;
}

const initialState: AuthState = {
    user: null,
    session: null,
    loading: true,
    initialized: false,
};

const authSlice = createSlice({
    name: 'auth',
    initialState,
    reducers: {
        setUser: (state, action: PayloadAction<User | null>) => {
            state.user = action.payload;
            state.loading = false;
            state.initialized = true;
        },
        setSession: (state, action: PayloadAction<Session | null>) => {
            state.session = action.payload;
        },
        setLoading: (state, action: PayloadAction<boolean>) => {
            state.loading = action.payload;
        },
        logout: (state) => {
            state.user = null;
            state.session = null;
            state.loading = false;
        },
    },
});

export const { setUser, setSession, setLoading, logout } = authSlice.actions;
export default authSlice.reducer;
