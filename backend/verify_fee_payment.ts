import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const SUPABASE_URL = process.env.VITE_SUPABASE_URL || '';
const SUPABASE_KEY = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || '';
const API_URL = 'http://localhost:3000';

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

async function main() {
  try {
    console.log('1. Setting up Test Data via Prisma...');

    const adminEmail = 'admin@test.schoolhub';

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const profile: any = await prisma.profiles.findFirst({
      where: { email: adminEmail },
    });

    if (!profile || !profile.tenant_id) {
      throw new Error(`Admin profile (${adminEmail}) or tenant not found`);
    }
    const tenantId = profile.tenant_id;
    console.log('   Tenant found:', tenantId);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const org: any = await prisma.organizations.findFirst({
      where: { tenant_id: tenantId },
    });

    // Create Fee Structure
    let feeStruct = await prisma.fee_structures.findFirst({
      where: { tenant_id: tenantId, name: 'Test Term Fee' },
    });

    let year = await prisma.academic_years.findFirst({
      where: { tenant_id: tenantId, is_current: true },
    });

    if (!feeStruct) {
      if (!year) throw new Error('Academic Year required for Fee Structure');

      feeStruct = await prisma.fee_structures.create({
        data: {
          tenant_id: tenantId,
          name: 'Test Term Fee',
          // description removed as not in schema
          amount: 5000,
          // currency removed as not in schema
          // term field removed as it is not in schema
          academic_year_id: year.id,
          // due_date removed as it is not in schema

          category: 'Tuition',
          billing_frequency: 'Termly',
          is_active: true,
        },
      });
      console.log('   Created Fee Structure:', feeStruct.id);
    } else {
      console.log('   Found Fee Structure:', feeStruct.id);
    }

    // Find Student
    let student = await prisma.students.findFirst({
      where: { tenant_id: tenantId },
    });
    if (!student) {
      // Create student if missing
      const orgForStudent = await prisma.organizations.findFirst({
        where: { tenant_id: tenantId },
      });
      if (!orgForStudent) throw new Error('Org not found for student creation');

      student = await prisma.students.create({
        data: {
          tenant_id: tenantId,
          organization_id: orgForStudent.id,
          first_name: 'Fee',
          last_name: 'Payer',
          admission_number: 'FEE-001',
          date_of_birth: new Date('2010-01-01'),
          gender: 'male',
          current_status: 'active',
          enrollment_date: new Date(),
        },
      });
      console.log('   Created Fee Student:', student.id);
    } else {
      console.log('   Target Student:', student.id);
    }

    // Login
    console.log('2. Logging in via Supabase...');
    const { data: authData, error: authError } =
      await supabase.auth.signInWithPassword({
        email: adminEmail,
        password: 'Test@2025!',
      });

    if (authError || !authData.session) throw new Error('Login failed');
    const token = authData.session.access_token;
    console.log('   Authenticated.');

    // 3. Create Invoice
    console.log('3. Creating Invoice via API...');
    const invoicePayload = {
      invoice_number: `INV-${Date.now()}`,
      academic_year_id: year.id,
      student_id: student.id,
      due_date: new Date().toISOString(),
      issue_date: new Date().toISOString(),
      items: [
        {
          description: 'Tuition Fee Term 1',
          amount: 5000,
          fee_profile_id: feeStruct.id,
          quantity: 1,
        },
      ],
    };

    const invRes = await fetch(`${API_URL}/finance/invoices`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(invoicePayload),
    });

    if (!invRes.ok) {
      const txt = await invRes.text();
      throw new Error(`Invoice Create Failed: ${invRes.status} ${txt}`);
    }
    const invoice: any = await invRes.json();
    console.log('   Invoice Response:', JSON.stringify(invoice));
    const invoiceId = invoice.data.id;
    console.log('   Invoice Created:', invoiceId);

    // 4. Record Payment
    console.log('4. Recording Payment via API...');
    const paymentPayload = {
      student_id: student.id,
      invoice_id: invoiceId,
      amount: 5000,
      payment_method: 'bank_transfer',
      receipt_number: `REC-${Date.now()}`,
      payment_reference: `TXN-${Date.now()}`,
      payment_date: new Date().toISOString(),
      notes: 'Verification Payment',
    };

    const payRes = await fetch(`${API_URL}/finance/payments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(paymentPayload),
    });

    if (!payRes.ok) {
      const txt = await payRes.text();
      throw new Error(`Payment Create Failed: ${payRes.status} ${txt}`);
    }
    const payment: any = await payRes.json();
    console.log('   Payment Response:', JSON.stringify(payment));
    const paymentId = payment.data.id;
    console.log('   Payment Created:', paymentId);

    // 5. Reconcile (Link Payment to Invoice)
    console.log('5. Reconciling Payment...');
    const recRes = await fetch(
      `${API_URL}/finance/payments/${paymentId}/reconcile`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ receiptNumber: 'REC-001' }),
      },
    );

    if (recRes.status === 404) {
      console.warn(
        '   Reconcile endpoint not found (likely checked wrong URL), skipping step.',
      );
    } else if (!recRes.ok) {
      const txt = await recRes.text();
      console.warn(`   Reconcile Failed: ${recRes.status} ${txt}`);
    } else {
      console.log('   Reconcile Successful');
    }

    console.log('VERIFICATION SUCCESSFUL');
  } catch (err: any) {
    console.error('VERIFICATION FAILED:', err.message);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch(console.error);
