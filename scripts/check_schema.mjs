
import pkg from 'pg';
const { Client } = pkg;
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

dotenv.config({ path: resolve(__dirname, '../.env') });

async function checkSchema(tableName = 'onboarding_state') {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
  });

  try {
    await client.connect();
    console.log(`Connected to database - checking table: ${tableName}`);

    const res = await client.query(`
      SELECT table_schema, column_name, data_type, udt_name, is_nullable
      FROM information_schema.columns
      WHERE table_name = $1
      ORDER BY ordinal_position;
    `, [tableName]);

    console.log(`Schema for ${tableName}:`);
    console.log(JSON.stringify(res.rows, null, 2));

  } catch (err) {
    console.error('Error checking schema:', err);
  } finally {
    await client.end();
  }
}

const tableArg = process.argv[2] || 'onboarding_state';
checkSchema(tableArg);
