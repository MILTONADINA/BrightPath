/**
 * Redux Store Configuration
 * Blueprint Requirement: Redux Toolkit + RTK Query (Line 46)
 */

import { configureStore } from '@reduxjs/toolkit';
import { rootReducer } from './rootReducer';


export const store = configureStore({
    reducer: rootReducer,
    middleware: (getDefaultMiddleware) =>
        getDefaultMiddleware({
            serializableCheck: {
                // Ignore these action types for date objects
                ignoredActions: ['persist/PERSIST', 'persist/REHYDRATE'],
            },
        }),
    devTools: process.env.NODE_ENV !== 'production',
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
