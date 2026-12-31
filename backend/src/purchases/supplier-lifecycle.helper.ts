import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { NamedApproverService } from '../approver-grants/named-approver.service';
import {
  authorize,
  keyset,
  type PurchaseActor,
} from './purchase-access.helper';
import type { KeysetDto } from './purchases.dto';
import type {
  SupplierChangeDto,
  SupplierPageDto,
} from './purchasing-setup.dto';

const latest = (where: PurchaseActor['scope']) => ({
  events: { where, orderBy: { revision: 'desc' as const }, take: 1 },
});

export async function supplierPage(
  db: Prisma.TransactionClient,
  actor: PurchaseActor,
  { limit, cursor }: KeysetDto,
): Promise<SupplierPageDto> {
  const page = keyset(actor, 'GET /finance/suppliers', cursor, limit);
  const rows = await db.suppliers.findMany({
    where: { ...page.where, revision: { not: null } },
    orderBy: { id: 'asc' },
    take: limit + 1,
    include: latest(actor.scope),
  });
  return {
    pagination: 'LIVE_KEYSET',
    next_cursor: page.next(rows),
    preparer: actor.preparer,
    suppliers: rows.slice(0, limit).map((row) => {
      const event = row.events[0];
      if (!event || !row.revision || row.revision !== event.revision)
        throw new ConflictException('Incomplete supplier');
      const pending = event.action === 'CREATE' || event.action === 'CORRECT';
      const details = pending ? event : row;
      return {
        id: row.id,
        revision: row.revision,
        name: details.name ?? row.name,
        tax_id: details.tax_id ?? '',
        payment_terms: details.payment_terms ?? '',
        reason: event.reason,
        current_name: pending && row.is_active ? row.name : undefined,
        status: row.ended_at
          ? 'Ended'
          : pending
            ? row.approved_revision && !row.is_active
              ? 'Blocked'
              : 'Pending'
            : 'Approved',
        canApprove:
          pending &&
          !row.ended_at &&
          actor.approver &&
          actor.principal !== event.actor_id,
      };
    }),
  };
}

function details(dto: SupplierChangeDto) {
  const create = dto.action === 'CREATE';
  const edit = create || dto.action === 'CORRECT';
  if (
    create
      ? dto.supplier_id !== undefined || dto.revision !== undefined
      : !dto.supplier_id || !dto.revision
  )
    throw new BadRequestException('Choose the current supplier revision');
  if (
    edit
      ? !dto.name
      : [dto.name, dto.tax_id, dto.payment_terms].some(
          (field) => field !== undefined,
        )
  )
    throw new BadRequestException('Invalid supplier details');
  return {
    name: dto.name?.trim() ?? null,
    tax_id: dto.tax_id?.trim().toUpperCase() || null,
    payment_terms: dto.payment_terms?.trim() || null,
  };
}

export async function changeSupplier(
  tx: Prisma.TransactionClient,
  named: NamedApproverService,
  actor: PurchaseActor,
  dto: SupplierChangeDto,
) {
  const { principal, scope } = actor;
  const { action, intent_id, reason } = dto;
  await authorize(tx, actor, 'supplier', action === 'APPROVE');
  const fields = details(dto);
  const revision = (dto.revision ?? 0) + 1;
  const prior = await tx.procurement_supplier_events.findFirst({
    where: { ...scope, intent_id },
  });
  if (prior) {
    if (
      prior.action !== action ||
      prior.actor_id !== principal ||
      prior.revision !== revision ||
      (dto.supplier_id && dto.supplier_id !== prior.supplier_id) ||
      prior.reason !== reason ||
      prior.name !== fields.name ||
      prior.payment_terms !== fields.payment_terms ||
      prior.tax_id !== fields.tax_id
    )
      throw new ConflictException('Intent already used');
    if (action === 'APPROVE')
      await named.requireNamedApprover(
        scope.organization_id,
        'FINANCE_SUPPLIER',
        principal,
        tx,
      );
    return { id: prior.supplier_id, revision };
  }
  const current = dto.supplier_id
    ? await tx.suppliers.findFirst({
        where: {
          ...scope,
          id: dto.supplier_id,
          ended_at: null,
        },
        include: latest(scope),
      })
    : null;
  if (dto.supplier_id && !current) throw new NotFoundException();
  if (current && current.revision !== dto.revision)
    throw new ConflictException('Supplier changed');
  const { tax_id, name, payment_terms } = fields;
  if (
    tax_id &&
    (await tx.suppliers.findFirst({
      where: {
        ...scope,
        ended_at: null,
        id: { not: dto.supplier_id },
        OR: [
          { tax_id: { equals: tax_id, mode: 'insensitive' } },
          { pending_tax_id: tax_id },
        ],
      },
      select: { id: true },
    }))
  )
    throw new ConflictException('Tax ID already in use');
  let id: string;
  if (!current) {
    const created = await tx.suppliers.create({
      data: {
        ...scope,
        name: name!,
        tax_id,
        payment_terms,
        revision,
        is_active: false,
      },
      select: { id: true },
    });
    id = created.id;
  } else {
    id = current.id;
    let change: Prisma.suppliersUpdateManyMutationInput;
    if (action === 'APPROVE') {
      const proposal = current.events[0];
      if (
        !proposal?.name ||
        proposal.revision !== dto.revision ||
        !['CREATE', 'CORRECT'].includes(proposal.action)
      )
        throw new ConflictException('No proposal');
      // A correction cannot erase authorship. Only the acting principal's
      // participation matters, so a single matching event is sufficient.
      const earlier = await tx.procurement_supplier_events.findFirst({
        where: {
          ...scope,
          supplier_id: id,
          actor_id: principal,
          action: { in: ['CREATE', 'CORRECT'] },
          revision: {
            gt: current.approved_revision ?? 0,
            lt: proposal.revision,
          },
        },
        select: { actor_id: true },
      });
      await named.requireNamedApproverForWork(
        scope.organization_id,
        'FINANCE_SUPPLIER',
        principal,
        earlier ? [proposal.actor_id, earlier.actor_id] : [proposal.actor_id],
        tx,
      );
      change = {
        name: proposal.name,
        tax_id: proposal.tax_id,
        payment_terms: proposal.payment_terms,
        is_active: true,
        pending_tax_id: null,
        approved_revision: proposal.revision,
      };
    } else if (action === 'END') {
      change = { is_active: false, ended_at: new Date(), pending_tax_id: null };
    } else {
      change = {
        pending_tax_id: tax_id,
        is_active:
          !!current.approved_revision &&
          current.payment_terms === payment_terms,
      };
    }
    const updated = await tx.suppliers.updateMany({
      where: { ...scope, id, revision: dto.revision, ended_at: null },
      data: { ...change, revision, updated_at: new Date() },
    });
    if (!updated.count) throw new ConflictException('Supplier changed');
  }
  await tx.procurement_supplier_events.create({
    data: {
      ...scope,
      supplier_id: id,
      revision,
      action,
      actor_id: principal,
      reason,
      intent_id,
      ...fields,
    },
  });
  return { id, revision };
}
