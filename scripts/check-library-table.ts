
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import path from 'path';

const envPath = path.resolve(process.cwd(), '.env.local');
dotenv.config({ path: envPath });

const supabase = createClient(process.env.VITE_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);

async function checkLibrary() {
  console.log('Checking library_books table...');
  const { data, error } = await supabase.from('library_books').select('count').limit(1);
  
  if (error) {
    console.error('Error accessing library_books:', error);
    process.exit(1);
  } else {
    console.log('Success! library_books table exists.');
    console.log('Data:', data);
  }
}

checkLibrary();
