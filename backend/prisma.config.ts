import path from 'node:path';
import { defineConfig } from 'prisma/config';

// Load env vars for DATABASE_URL / DIRECT_URL
import 'dotenv/config';

export default defineConfig({
  schema: path.join(__dirname, 'prisma', 'schema.prisma'),

  // datasource URL for introspection (db pull) and other CLI commands
  datasource: {
    url: process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? '',
  },

  migrate: {
    async adapter() {
      // Use pg adapter for standard PostgreSQL (Supabase)
      const { PrismaPg } = await import('@prisma/adapter-pg');
      const { Pool } = await import('pg');

      const connectionString =
        process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? '';

      const pool = new Pool({ connectionString });
      return new PrismaPg(pool, { schema: 'public' });
    },
  },
});
