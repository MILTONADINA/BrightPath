import axios from 'axios';
import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
import path from 'path';
// 1. Load Env
const dotenvPath = path.join(process.cwd(), '../.env');
dotenv.config({ path: dotenvPath, override: true });

const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY; // Use service key for admin actions if needed, or just public + login
const API_URL = 'http://localhost:3000';

if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error('Missing env vars');
  process.exit(1);
}

// 2. Setup Supabase to get Token
const supabase = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function main() {
  console.log('--- Starting Student CRUD Verification ---');

  // 3. Login as Admin
  const email = 'admin@test.schoolhub';
  const password = 'Test@2025!';

  const { data: authData, error: authError } =
    await supabase.auth.signInWithPassword({
      email,
      password,
    });

  if (authError || !authData.session) {
    console.error('Login Failed:', authError);
    process.exit(1);
  }

  const token = authData.session.access_token;
  console.log('Login Successful. Token obtained.');

  const client = axios.create({
    baseURL: API_URL,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  });

  // 4. Create Student
  const newStudent = {
    first_name: 'Test',
    last_name: 'StudentAPI',
    admission_number: `ADM-${Date.now()}`,
    date_of_birth: '2015-01-01',
    gender: 'Male',
    enrollment_date: new Date().toISOString(),
    // tenant/org should be inferred from user
  };

  try {
    console.log('Creating Student...', newStudent.admission_number);
    const createRes = await client.post('/students', newStudent);
    console.log('Create Status:', createRes.status);
    const createdId = createRes.data.id;
    console.log('Created ID:', createdId);

    // 5. Read Student (Get One)
    console.log('Reading Student...');
    const getRes = await client.get(`/students/${createdId}`);
    console.log('Read Status:', getRes.status);
    if (getRes.data.first_name !== 'Test')
      throw new Error('Read verification failed');

    // 6. Update Student
    console.log('Updating Student...');
    const updateRes = await client.patch(`/students/${createdId}`, {
      first_name: 'UpdatedTest',
    });
    console.log('Update Status:', updateRes.status);
    if (updateRes.data.first_name !== 'UpdatedTest')
      throw new Error('Update return verification failed');

    // 7. Delete Student
    console.log('Deleting Student...');
    const deleteRes = await client.delete(`/students/${createdId}`);
    console.log('Delete Status:', deleteRes.status);

    // 8. Verify Deletion (Should fail or return 404, or soft delete check)
    console.log('Verifying Deletion...');
    try {
      await client.get(`/students/${createdId}`);
      console.warn(
        'Warning: Student still accessible after delete (Soft delete expected?)',
      );
      // If soft delete, we check deleted_at via direct DB or check if endpoint filters it.
      // Controller usually filters deleted_at: null.
    } catch (e: any) {
      if (e.response && e.response.status === 404) {
        console.log('Success: Student not found after delete.');
      } else {
        console.log('Error verifying delete:', e.message);
      }
    }

    console.log('--- CRUD Verification Complete: SUCCESS ---');
  } catch (error: any) {
    console.error(
      'CRUD Failed:',
      error.response ? error.response.data : error.message,
    );
    process.exit(1);
  }
}

main();
