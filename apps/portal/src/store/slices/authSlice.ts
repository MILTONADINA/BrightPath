/**
 * Auth Slice — DEPRECATED
 * 
 * Authentication state is managed by AuthContext (src/contexts/AuthContext.tsx).
 * This slice is kept as a no-op to avoid breaking the Redux store configuration.
 * Do NOT use this slice for any new code.
 */

import { createSlice } from '@reduxjs/toolkit';

export interface AuthState {
    _deprecated: true;
}

const initialState: AuthState = {
    _deprecated: true,
};

const authSlice = createSlice({
    name: 'auth',
    initialState,
    reducers: {},
});

export default authSlice.reducer;
