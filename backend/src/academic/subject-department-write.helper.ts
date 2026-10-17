import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateSubjectDto, UpdateSubjectDto } from './dto/subject.dto';

async function assertDepartment(
  prisma: PrismaService,
  tenantId: string,
  departmentId?: string,
) {
  if (!departmentId) return;
  const department = await prisma.departments.findFirst({
    where: { id: departmentId, tenant_id: tenantId, is_active: true },
    select: { id: true },
  });
  if (!department) throw new NotFoundException('Department not found');
}

export async function subjectCreateData(
  prisma: PrismaService,
  tenantId: string,
  data: CreateSubjectDto,
): Promise<Prisma.subjectsUncheckedCreateInput> {
  await assertDepartment(prisma, tenantId, data.department_id);
  return {
    tenant_id: tenantId,
    name: data.name,
    code: data.code,
    description: data.description,
    category: data.category,
    department_id: data.department_id,
    is_active: data.is_active,
  };
}

export async function subjectUpdateData(
  prisma: PrismaService,
  tenantId: string,
  data: UpdateSubjectDto,
): Promise<Prisma.subjectsUncheckedUpdateInput> {
  await assertDepartment(prisma, tenantId, data.department_id);
  return {
    name: data.name,
    code: data.code,
    description: data.description,
    category: data.category,
    department_id: data.department_id,
    is_active: data.is_active,
  };
}
