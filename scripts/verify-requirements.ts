import { createClient } from '@supabase/supabase-js';
import Redis from 'ioredis';
import http from 'http';
import { config } from 'dotenv';
import { existsSync } from 'fs';
import { join } from 'path';

config();

async function verify() {
  console.log('--- Requirements Verification ---');

  // 1. Supabase
  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  const supabaseKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseKey) {
    console.log('Supabase: MISSING CONFIG');
  } else {
    try {
      const supabase = createClient(supabaseUrl, supabaseKey);
      const { error } = await supabase.from('profiles').select('id').limit(1);
      console.log(`Supabase: ${error ? 'ERROR - ' + error.message : 'ACCESSIBLE'}`);
    } catch (e) {
      console.log(`Supabase: EXCEPTION - ${e.message}`);
    }
  }

  // 2. Redis
  const redis = new Redis({
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379'),
    password: process.env.REDIS_PASSWORD || 'dev_redis_password',
    connectTimeout: 2000,
    lazyConnect: true
  });
  try {
    await redis.connect();
    const pong = await redis.ping();
    console.log(`Redis: ${pong === 'PONG' ? 'ACCESSIBLE' : 'PING FAILED'}`);
    await redis.quit();
  } catch (e) {
    console.log(`Redis: NOT RUNNING - ${e.message}`);
  }

  // 3. Backend
  const backendUrl = process.env.BACKEND_URL || 'http://localhost:3001';
  const url = new URL(backendUrl);
  const checkBackend = () => new Promise((resolve) => {
    const req = http.request({
      hostname: url.hostname,
      port: url.port || 3001,
      path: '/health',
      method: 'GET',
      timeout: 2000,
    }, (res) => resolve('RUNNING'));
    req.on('error', () => resolve('NOT RUNNING'));
    req.on('timeout', () => { req.destroy(); resolve('TIMEOUT'); });
    req.end();
  });
  const backendStatus = await checkBackend();
  console.log(`Backend Server: ${backendStatus}`);

  // 4. Test Users
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceKey) {
    console.log('Test Users: MISSING SERVICE KEY');
  } else {
    try {
      const supabase = createClient(supabaseUrl!, serviceKey);
      const { data: users, error } = await supabase.auth.admin.listUsers();
      if (error) {
        console.log(`Test Users: ERROR - ${error.message}`);
      } else {
        const testEmails = [
          'platform.admin@test.schoolhub',
          'owner@test.schoolhub',
          'principal@test.schoolhub',
          'admin@test.schoolhub',
          'finance@test.schoolhub',
          'teacher@test.schoolhub',
          'parent@test.schoolhub',
          'student@test.schoolhub'
        ];
        const existingEmails = users.users.map(u => u.email);
        const found = testEmails.filter(email => existingEmails.includes(email));
        console.log(`Test Users: Found ${found.length}/${testEmails.length}`);
        if (found.length < testEmails.length) {
          const missing = testEmails.filter(email => !existingEmails.includes(email));
          console.log(`Missing: ${missing.join(', ')}`);
        }
      }
    } catch (e) {
      console.log(`Test Users: EXCEPTION - ${e.message}`);
    }
  }
}

verify();
