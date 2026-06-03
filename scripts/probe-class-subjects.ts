
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });

const supabaseUrl = process.env.VITE_SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

async function debug() {
  console.log('--- Probing class_subjects ---');
  const res = await supabase.from('class_subjects').select('*').limit(1);
  console.log('Result:', JSON.stringify(res, null, 2));
}

debug();
