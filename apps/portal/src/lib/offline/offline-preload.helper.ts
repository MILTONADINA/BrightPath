import { supabase } from '@/lib/auth/supabase-client';
import { backendApi } from '@/lib/api/backendApi';
import { MetadataStore, OfflineCache } from './indexedDB';

interface OfflinePreloadBundle {
    students: unknown[];
    classes: unknown[];
    subjects: unknown[];
    attendance: unknown[];
    messages: unknown[];
}

export async function preloadOfflineBundle(): Promise<void> {
    const { data, error } = await supabase.auth.getUser();
    if (error) throw error;
    if (!data.user) return;

    const { data: offlineData } = await backendApi.get<OfflinePreloadBundle>(
        '/offline/preload',
    );
    if (!offlineData) return;

    if (offlineData.students?.length) {
        await OfflineCache.saveMany('students', offlineData.students);
        await MetadataStore.setLastSync('students');
    }
    if (offlineData.attendance?.length) {
        await OfflineCache.saveMany('attendance', offlineData.attendance);
        await MetadataStore.setLastSync('attendance');
    }
    if (offlineData.messages?.length) {
        await OfflineCache.saveMany('messages', offlineData.messages);
        await MetadataStore.setLastSync('messages');
    }
}
