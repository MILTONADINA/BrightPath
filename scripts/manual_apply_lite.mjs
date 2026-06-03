
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SUPABASE_URL = 'https://goyccjlekcczyyjipcqx.supabase.co';
const SUPABASE_KEY = 'process.env.SUPABASE_SERVICE_ROLE_KEY';

const migrationPath = path.resolve(__dirname, '../supabase/migrations/20260120000001_manual_rpc_fix.sql');
console.log('Reading migration from:', migrationPath);

try {
    const sql = fs.readFileSync(migrationPath, 'utf8');
    console.log('SQL length:', sql.length);

    // Call exec_sql RPC
    console.log('Executing via RPC exec_sql...');
    fetch(SUPABASE_URL + '/rest/v1/rpc/exec_sql', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'apikey': SUPABASE_KEY,
            'Authorization': 'Bearer ' + SUPABASE_KEY,
            'Prefer': 'return=minimal' // Just to be safe
        },
        body: JSON.stringify({ query: sql })
    }).then(async (res) => {
        console.log('Status:', res.status);
        const text = await res.text();
        console.log('Response:', text);
        if (res.ok) {
            console.log('SUCCESS: Migration applied.');
        } else {
            console.log('FAILURE: Could not apply migration.');
        }
    }).catch(err => {
        console.error('Network Error:', err);
    });

} catch (e) {
    console.error('File Error:', e);
}
