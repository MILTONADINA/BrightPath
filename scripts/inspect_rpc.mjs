import pkg from 'pg';
const { Client } = pkg;
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

dotenv.config({ path: resolve(__dirname, '../.env') });

async function getFunctionDef() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
  });

  try {
    await client.connect();
    const res = await client.query(`
      SELECT pg_get_functiondef(p.oid) as def
      FROM pg_proc p 
      JOIN pg_namespace n ON p.pronamespace = n.oid 
      WHERE n.nspname = 'public' 
      AND p.proname = 'track_onboarding_event';
    `);
    if (res.rows.length > 0) {
      const fs = await import('fs');
      fs.writeFileSync('rpc_definition.sql', res.rows[0].def);
      console.log('Function definition written to rpc_definition.sql');
    } else {
      console.log('Function NOT FOUND');
    }
  } catch (err) {
    console.error(err);
  } finally {
    await client.end();
  }
}

getFunctionDef();
