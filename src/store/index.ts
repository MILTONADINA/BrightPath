/**
 * Redux Store Configuration
 * Blueprint Requirement: Redux Toolkit + RTK Query (Line 46)
 */

import { configureStore } from '@reduxjs/toolkit';
import { setupListeners } from '@reduxjs/toolkit/query';
import { rootReducer } from './rootReducer';
import { studentsApi } from './api/studentsApi';
import { gradesApi } from './api/gradesApi';
import { attendanceApi } from './api/attendanceApi';
import { feesApi } from './api/feesApi';
import { staffApi } from './api/staffApi';
import { messagesApi } from './api/messagesApi';

export const store = configureStore({
    reducer: rootReducer,
    middleware: (getDefaultMiddleware) =>
        getDefaultMiddleware({
            serializableCheck: {
                // Ignore these action types for date objects
                ignoredActions: ['persist/PERSIST', 'persist/REHYDRATE'],
            },
        }).concat(
            studentsApi.middleware,
            gradesApi.middleware,
            attendanceApi.middleware,
            feesApi.middleware,
            staffApi.middleware,
            messagesApi.middleware
        ),
    devTools: process.env.NODE_ENV !== 'production',
});

// Optional: Set up listeners for refetchOnFocus/refetchOnReconnect
setupListeners(store.dispatch);

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
