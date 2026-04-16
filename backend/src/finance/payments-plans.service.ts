import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PaymentsPlansService {
  constructor(private prisma: PrismaService) {}

  async createPaymentPlan(
    tenantId: string,
    data: {
      studentId: string;
      totalAmount: number;
      installmentsCount: number;
      frequency: string;
      startDate: string;
      currency: string;
    },
  ) {
    const startDate = new Date(data.startDate);
    const endDate = new Date(startDate);

    if (data.frequency === 'monthly') {
      endDate.setMonth(endDate.getMonth() + data.installmentsCount);
    } else if (data.frequency === 'weekly') {
      endDate.setDate(endDate.getDate() + data.installmentsCount * 7);
    } else if (data.frequency === 'termly') {
      endDate.setMonth(endDate.getMonth() + data.installmentsCount * 4);
    }

    return this.prisma.$transaction(async (tx) => {
      const plan = await tx.payment_plans.create({
        data: {
          tenant_id: tenantId,
          student_id: data.studentId,
          total_amount: data.totalAmount,
          installments_count: data.installmentsCount,
          frequency: data.frequency,
          start_date: startDate,
          end_date: endDate,
          currency: data.currency,
          status: 'active',
        },
      });

      // Safe integer arithmetic to avoid floating-point errors
      const totalCents = Math.round(data.totalAmount * 100);
      const baseCents = Math.floor(totalCents / data.installmentsCount);
      const lastCents = totalCents - baseCents * (data.installmentsCount - 1);
      const baseAmount = baseCents / 100;
      const lastAmount = lastCents / 100;

      for (let i = 0; i < data.installmentsCount; i++) {
        const dueDate = new Date(startDate);
        if (data.frequency === 'monthly') {
          dueDate.setMonth(dueDate.getMonth() + i);
        } else if (data.frequency === 'weekly') {
          dueDate.setDate(dueDate.getDate() + i * 7);
        } else if (data.frequency === 'termly') {
          dueDate.setMonth(dueDate.getMonth() + i * 4);
        }

        const isLast = i === data.installmentsCount - 1;
        await tx.payment_installments.create({
          data: {
            payment_plan_id: plan.id,
            installment_number: i + 1,
            amount: isLast ? lastAmount : baseAmount,
            due_date: dueDate,
            status: 'pending',
          },
        });
      }

      return plan;
    });
  }
}
