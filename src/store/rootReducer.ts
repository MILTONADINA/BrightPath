/**
 * Root Reducer
 * Combines all Redux slices and RTK Query APIs
 */

import { combineReducers } from '@reduxjs/toolkit';
import authReducer from './slices/authSlice';
import uiReducer from './slices/uiSlice';
import offlineReducer from './slices/offlineSlice';
import { studentsApi } from './api/studentsApi';
import { gradesApi } from './api/gradesApi';
import { attendanceApi } from './api/attendanceApi';
import { feesApi } from './api/feesApi';
import { staffApi } from './api/staffApi';
import { messagesApi } from './api/messagesApi';

export const rootReducer = combineReducers({
    // Local state slices
    auth: authReducer,
    ui: uiReducer,
    offline: offlineReducer,

    // RTK Query API slices
    [studentsApi.reducerPath]: studentsApi.reducer,
    [gradesApi.reducerPath]: gradesApi.reducer,
    [attendanceApi.reducerPath]: attendanceApi.reducer,
    [feesApi.reducerPath]: feesApi.reducer,
    [staffApi.reducerPath]: staffApi.reducer,
    [messagesApi.reducerPath]: messagesApi.reducer,
});
