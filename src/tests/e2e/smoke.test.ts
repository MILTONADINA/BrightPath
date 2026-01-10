import { describe, it, expect, beforeAll } from 'vitest';
import { supabase } from '@/integrations/supabase/client';

describe('App Smoke Test', () => {
    it('should be able to connect to Supabase', async () => {
        const { data, error } = await supabase.from('students').select('count', { count: 'exact', head: true });
        expect(error).toBeNull();
        expect(data).toBeDefined();
    });

    it('should load key configuration', () => {
        const url = import.meta.env.VITE_SUPABASE_URL;
        const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
        expect(url).toBeDefined();
        expect(key).toBeDefined();
        expect(url.length).toBeGreaterThan(0);
    });

    // We can't easily test React rendering in this node-based environment without JSDOM setup in vitest config
    // Assuming this test suite runs within the configured Vitest environment which supports it?
    // If not, we stick to logic/API tests.
});
