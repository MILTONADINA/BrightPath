
import pg from 'pg';
const { Client } = pg;

const DATABASE_URL = process.env.DATABASE_URL || 'postgresql://postgres.goyccjlekcczyyjipcqx:myltonnE%409906.%2C@aws-0-us-west-2.pooler.supabase.com:5432/postgres';

const client = new Client({
  connectionString: DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

async function run() {
    try {
        await client.connect();
        const dbName = 'postgres'; 
        console.log(`Killing connections for DB: ${dbName}...`);

        const res = await client.query(`
            SELECT pg_terminate_backend(pid)
            FROM pg_stat_activity
            WHERE pid <> pg_backend_pid()
            AND datname = $1
            AND state = 'idle' -- Only kill idle ones to be safe, or remove this line to kill all
        `, [dbName]);

        console.log(`Terminated ${res.rowCount} connections.`);

    } catch (e) {
        console.error('Error:', e);
    } finally {
        await client.end();
    }
}

run();
