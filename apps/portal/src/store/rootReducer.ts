/**
 * Root Reducer
 * Combines all Redux slices and RTK Query APIs
 */

import { combineReducers } from '@reduxjs/toolkit';
import authReducer from './slices/authSlice';
import uiReducer from './slices/uiSlice';
import offlineReducer from './slices/offlineSlice';


export const rootReducer = combineReducers({
    // Local state slices
    auth: authReducer,
    ui: uiReducer,
    offline: offlineReducer,
});
