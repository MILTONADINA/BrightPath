import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';
import axios from 'axios';

const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const API_URL = 'http://[::1]:3000'; // Backend URL (IPv6 explicit)

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error('Missing Supabase env vars');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

async function main() {
  console.log('Logging in as Admin...');
  const { data: authData, error: authError } =
    await supabase.auth.signInWithPassword({
      email: 'admin@test.schoolhub',
      password: 'Test@2025!',
    });

  if (authError || !authData.session) {
    console.error('Login failed:', authError?.message);
    process.exit(1);
  }

  const token = authData.session.access_token;
  console.log('Login successful. Token acquired.');

  const client = axios.create({
    baseURL: API_URL,
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  // 1. Create Staff
  const newStaff = {
    fullName: 'Test Staff Member',
    email: `test.staff.${Date.now()}@test.schoolhub`,
    phone: '+254700000000',
    hireDate: new Date().toISOString().split('T')[0],
    designation: 'Tester',
    employeeType: 'full_time',
  };

  console.log('Creating Staff:', newStaff.email);
  try {
    const createRes = await client.post('/staff', newStaff);
    console.log('Create Staff Response:', createRes.status, createRes.data.id);
    const staffId = createRes.data.id;

    // 2. Get Staff
    console.log('Fetching Staff List...');
    const listRes = await client.get('/staff');
    const created = listRes.data.data.find((s: any) => s.id === staffId);
    if (created) {
      console.log('Staff found in list:', created.staff_number);
    } else {
      console.error('Staff NOT found in list!');
    }

    // 3. Delete Staff
    console.log('Deleting Staff:', staffId);
    const deleteRes = await client.delete(`/staff/${staffId}`);
    console.log('Delete Staff Response:', deleteRes.status);
  } catch (error: any) {
    if (axios.isAxiosError(error)) {
      console.error('Axios Error:', error.message);
      console.error('Code:', error.code);
      console.error('Status:', error.response?.status);
      console.error('Data:', JSON.stringify(error.response?.data, null, 2));
    } else {
      console.error('Unknown Error:', error);
    }
  }
}

main();
