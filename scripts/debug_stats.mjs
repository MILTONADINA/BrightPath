
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient({
    datasources: {
        db: {
            url: process.env.DATABASE_URL || 'postgresql://postgres.goyccjlekcczyyjipcqx:myltonnE%409906.%2C@aws-0-us-west-2.pooler.supabase.com:5432/postgres'
        }
    }
});

async function run() {
    try {
        console.log('Connecting...');
        await prisma.$connect();
        
        // 1. Get User Tenant
        const email = 'admin_new@brightpath.com';
        const user = await prisma.profiles.findFirst({ where: { email } });
        if (!user) throw new Error('User not found');
        const tenantId = user.tenant_id;
        console.log('Tenant:', tenantId);

        // 2. Simulate Queries
        console.log('Query 1: Students Count');
        await prisma.students.count({
            where: { tenant_id: tenantId, deleted_at: null },
        });

        console.log('Query 2: Active Students');
        await prisma.students.count({
            where: {
                tenant_id: tenantId,
                current_status: 'active',
                deleted_at: null,
            },
        });

        console.log('Query 3: Staff Count');
        await prisma.staff.count({
            where: {
                tenant_id: tenantId,
                employment_status: { in: ['active', 'probation'] },
                deleted_at: null,
            },
        });

        console.log('Query 4: Active Classes');
        await prisma.classes.count({
             where: { tenant_id: tenantId, is_active: true },
        });

        console.log('Success!');
    } catch (e) {
        console.error('Error:', e);
    } finally {
        await prisma.$disconnect();
    }
}

run();
