/**
 * UI Slice
 * Redux state for UI elements (sidebar, theme, etc.)
 */

import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { principalScopeReset } from '../principal-scope';

export interface UIState {
    sidebarOpen: boolean;
    theme: 'light' | 'dark' | 'system';
    notifications: Array<{
        id: string;
        type: 'success' | 'error' | 'warning' | 'info';
        message: string;
        timestamp: number;
    }>;
}

const initialState: UIState = {
    sidebarOpen: true,
    theme: 'system',
    notifications: [],
};

const uiSlice = createSlice({
    name: 'ui',
    initialState,
    extraReducers: (builder) => {
        // FR-015: UI notifications belong to the principal that produced them.
        builder.addCase(principalScopeReset, (state) => {
            state.notifications = [];
        });
    },
    reducers: {
        toggleSidebar: (state) => {
            state.sidebarOpen = !state.sidebarOpen;
        },
        setSidebarOpen: (state, action: PayloadAction<boolean>) => {
            state.sidebarOpen = action.payload;
        },
        setTheme: (state, action: PayloadAction<'light' | 'dark' | 'system'>) => {
            state.theme = action.payload;
        },
        addNotification: (
            state,
            action: PayloadAction<{
                type: 'success' | 'error' | 'warning' | 'info';
                message: string;
            }>
        ) => {
            state.notifications.push({
                id: Date.now().toString(),
                ...action.payload,
                timestamp: Date.now(),
            });
        },
        removeNotification: (state, action: PayloadAction<string>) => {
            state.notifications = state.notifications.filter((n) => n.id !== action.payload);
        },
        clearNotifications: (state) => {
            state.notifications = [];
        },
    },
});

export const {
    toggleSidebar,
    setSidebarOpen,
    setTheme,
    addNotification,
    removeNotification,
    clearNotifications,
} = uiSlice.actions;

export default uiSlice.reducer;
