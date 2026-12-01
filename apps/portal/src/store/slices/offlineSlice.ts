/**
 * Offline Slice
 * Redux state for offline mode and sync queue
 */

import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { principalScopeReset } from '../principal-scope';

interface QueuedAction {
    id: string;
    type: string;
    payload: Record<string, unknown>;
    timestamp: number;
    retries: number;
}

export interface OfflineState {
    isOnline: boolean;
    queue: QueuedAction[];
    syncing: boolean;
    lastSyncAt: number | null;
}

const initialState: OfflineState = {
    isOnline: navigator.onLine,
    queue: [],
    syncing: false,
    lastSyncAt: null,
};

const offlineSlice = createSlice({
    name: 'offline',
    initialState,
    extraReducers: (builder) => {
        // FR-015: a principal change drops the previous principal's queued payloads.
        builder.addCase(principalScopeReset, () => ({ ...initialState, isOnline: navigator.onLine }));
    },
    reducers: {
        setOnlineStatus: (state, action: PayloadAction<boolean>) => {
            state.isOnline = action.payload;
        },
        queueAction: (state, action: PayloadAction<Omit<QueuedAction, 'id' | 'timestamp' | 'retries'>>) => {
            state.queue.push({
                id: Date.now().toString() + Math.random(),
                timestamp: Date.now(),
                retries: 0,
                ...action.payload,
            });
        },
        removeFromQueue: (state, action: PayloadAction<string>) => {
            state.queue = state.queue.filter((item) => item.id !== action.payload);
        },
        incrementRetry: (state, action: PayloadAction<string>) => {
            const item = state.queue.find((i) => i.id === action.payload);
            if (item) {
                item.retries += 1;
            }
        },
        setSyncing: (state, action: PayloadAction<boolean>) => {
            state.syncing = action.payload;
            if (!action.payload) {
                state.lastSyncAt = Date.now();
            }
        },
        clearQueue: (state) => {
            state.queue = [];
        },
    },
});

export const {
    setOnlineStatus,
    queueAction,
    removeFromQueue,
    incrementRetry,
    setSyncing,
    clearQueue,
} = offlineSlice.actions;

export default offlineSlice.reducer;
