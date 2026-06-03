import pkg from 'pg';
const { Client } = pkg;
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

dotenv.config({ path: resolve(__dirname, '../.env') });

async function checkPolicies() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
  });

  try {
    await client.connect();
    const res = await client.query(`
      SELECT * FROM pg_policies WHERE tablename = 'analytics_events'
    `);
    console.log('Policies for analytics_events:');
    console.log(JSON.stringify(res.rows, null, 2));

    const tableInfo = await client.query(`
      SELECT rowsecurity FROM pg_tables WHERE tablename = 'analytics_events'
    `);
    console.log('Table Security Info:');
    console.log(JSON.stringify(tableInfo.rows, null, 2));

  } catch (err) {
    console.error(err);
  } finally {
    await client.end();
  }
}

checkPolicies();
