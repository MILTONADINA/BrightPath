
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import pg from 'pg';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const { Client } = pg;

// Copied from .env
const DATABASE_URL = 'postgresql://postgres.goyccjlekcczyyjipcqx:myltonnE%409906.%2C@aws-0-us-west-2.pooler.supabase.com:5432/postgres';

const migrationPath = path.resolve(__dirname, '../supabase/migrations/20260120000001_manual_rpc_fix.sql');
console.log('Reading migration from:', migrationPath);

const client = new Client({
  connectionString: DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

async function run() {
  try {
    const sql = fs.readFileSync(migrationPath, 'utf8');
    console.log('Connecting to DB...');
    await client.connect();
    console.log('Connected. Running SQL...');
    
    await client.query(sql);
    console.log('SUCCESS: Migration applied.');
  } catch (err) {
    console.error('DB Error:', err);
  } finally {
    await client.end();
  }
}

run();
