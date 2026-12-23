import { BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  isExactGovernedAmount,
  isGovernedCurrency,
} from './governed-money.helper';

/** Feature 19 FR-031/FR-032: governed suppliers and purchase orders. */
export const PROCUREMENT_KINDS = ['SUPPLIER', 'PURCHASE_ORDER'] as const;
export type ProcurementKind = (typeof PROCUREMENT_KINDS)[number];
export const PROCUREMENT_EVENTS = ['PUBLISH', 'WITHDRAW'] as const;
export type ProcurementEvent = (typeof PROCUREMENT_EVENTS)[number];

export const PROCUREMENT_APPROVAL_FAMILY = {
  SUPPLIER: 'FINANCE_SUPPLIER',
  PURCHASE_ORDER: 'FINANCE_PURCHASE_ORDER',
} as const;
export type ProcurementApprovalFamily =
  (typeof PROCUREMENT_APPROVAL_FAMILY)[ProcurementKind];

/** The publication the answer is for: it holds only inside this transaction. */
export interface ProcurementApprovalWrite {
  tx: Prisma.TransactionClient;
  tenantId: string;
}

/** The school's named approvers, bound in the finance module (feature 30). */
export interface ProcurementApproverPort {
  isNamedApprover(
    schoolId: string,
    family: ProcurementApprovalFamily,
    personId: string,
    write: ProcurementApprovalWrite,
  ): Promise<boolean>;
}
export const PROCUREMENT_APPROVER_PORT = Symbol('PROCUREMENT_APPROVER_PORT');
export const REFUSING_PROCUREMENT_APPROVERS: ProcurementApproverPort = {
  isNamedApprover: () => Promise.resolve(false),
};

export interface ProcurementActor {
  tenantId: string;
  userId: string;
  scope: ActorOrganizationScope;
}
export interface ProcurementDraftInput {
  organization_id: string;
  kind: ProcurementKind;
  event_kind: ProcurementEvent;
  record_id?: string;
  currency?: string;
  content?: unknown;
  intent_id: string;
}
export interface ProcurementPublishInput {
  intent_id: string;
  expected_previous_id: string | null;
  effective_from?: string;
  reason: string;
}
export interface ProcurementDraft {
  id: string;
  organization_id: string;
  kind: ProcurementKind;
  record_id: string;
  event_kind: ProcurementEvent;
  content: Prisma.JsonObject;
  currency: string | null;
  total_amount: string | null;
  created_by: string;
  created_at: Date;
}
export interface ProcurementVersion extends Omit<
  ProcurementDraft,
  'created_by'
> {
  version: number;
  draft_id: string;
  supersedes_id: string | null;
  effective_from: Date;
  created_by: string;
  drafted_by: string;
}

export function invalidProcurement(): never {
  throw new BadRequestException({ code: 'FINANCE.PROCUREMENT.INVALID' });
}
export function procurementConflict(
  code:
    | 'VERSION_CONFLICT'
    | 'SUPPLIER_NOT_IN_FORCE'
    | 'ORDER_NUMBER_TAKEN' = 'VERSION_CONFLICT',
): never {
  throw new ConflictException({ code: `FINANCE.PROCUREMENT.${code}` });
}
/** The screen prompts to invite and name an approver from these details. */
export function approverRequired(
  reason: 'OWN_DRAFT' | 'NOT_NAMED_APPROVER',
  family: ProcurementApprovalFamily,
): never {
  throw new ConflictException({
    code: 'FINANCE.PROCUREMENT.APPROVER_REQUIRED',
    message:
      'A different person the school named for this approval must publish it.',
    details: { reason, family, action: 'INVITE_AND_NAME_APPROVER' },
  });
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SUPPLIER_FIELDS: Record<string, RegExp> = {
  name: /^(?=.*\S).{1,255}$/,
  category: /^.{1,100}$/,
  contact_person: /^.{1,255}$/,
  contact_email: /^[^\s@]{1,190}@[^\s@]{1,60}\.[^\s@]{2,24}$/,
  contact_phone: /^[+0-9() .-]{3,50}$/,
  tax_id: /^[A-Za-z0-9 ./-]{1,40}$/,
};
const ORDER_FIELDS = [
  'po_number',
  'supplier_id',
  'order_date',
  'expected_delivery',
  'lines',
];
const LINE_FIELDS = ['description', 'quantity', 'unit_price'];

function record(value: unknown, allowed: readonly string[]) {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    invalidProcurement();
  const out = value as Record<string, unknown>;
  if (Object.keys(out).some((key) => !allowed.includes(key)))
    invalidProcurement();
  return out;
}
function text(value: unknown, shape: RegExp): string {
  if (typeof value !== 'string' || !shape.test(value)) invalidProcurement();
  return value;
}
function day(value: unknown): string {
  const out = text(value, DATE);
  const parsed = new Date(`${out}T00:00:00.000Z`);
  if (
    !Number.isFinite(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== out
  )
    invalidProcurement();
  return out;
}

/** Closed supplier fields: a bank account or secret has nowhere to go. */
function supplierContent(value: unknown): Prisma.JsonObject {
  const input = record(value, Object.keys(SUPPLIER_FIELDS));
  const out: Record<string, string> = {};
  for (const [field, shape] of Object.entries(SUPPLIER_FIELDS))
    if (input[field] !== undefined) out[field] = text(input[field], shape);
  if (!out.name) invalidProcurement();
  return out;
}

/** Exact decimal text only; the database computes the stored total. */
function orderContent(value: unknown, currency: string): Prisma.JsonObject {
  const input = record(value, ORDER_FIELDS);
  const lines = input.lines;
  if (!Array.isArray(lines) || !lines.length || lines.length > 100)
    invalidProcurement();
  let total = new Prisma.Decimal(0);
  const checked = lines.map((entry: unknown) => {
    const line = record(entry, LINE_FIELDS);
    const quantity = text(line.quantity, /^[1-9]\d{0,8}$/);
    const unitPrice = text(line.unit_price, /^(0|[1-9]\d{0,9})(\.\d{1,2})?$/);
    if (!isExactGovernedAmount(unitPrice, currency)) invalidProcurement();
    total = total.plus(new Prisma.Decimal(unitPrice).times(quantity));
    return {
      description: text(line.description, /^(?=.*\S).{1,200}$/),
      quantity,
      unit_price: unitPrice,
    };
  });
  if (total.lte(0) || total.gt('9999999999.99')) invalidProcurement();
  const orderDate = day(input.order_date);
  const delivery =
    input.expected_delivery === undefined
      ? undefined
      : day(input.expected_delivery);
  if (delivery !== undefined && delivery < orderDate) invalidProcurement();
  return {
    po_number: text(input.po_number, /^[A-Za-z0-9._/-]{1,100}$/),
    supplier_id: text(input.supplier_id, UUID),
    order_date: orderDate,
    ...(delivery === undefined ? {} : { expected_delivery: delivery }),
    lines: checked,
  };
}

/** A new or superseding draft; a withdrawal copies the published content. */
export function validateProcurementDraft(input: ProcurementDraftInput): {
  content: Prisma.JsonObject | null;
  currency: string | null;
} {
  if (
    !PROCUREMENT_KINDS.includes(input.kind) ||
    !PROCUREMENT_EVENTS.includes(input.event_kind)
  )
    invalidProcurement();
  if (input.event_kind === 'WITHDRAW') {
    if (!input.record_id || input.content !== undefined || input.currency)
      invalidProcurement();
    return { content: null, currency: null };
  }
  if (input.kind === 'SUPPLIER') {
    if (input.currency) invalidProcurement();
    return { content: supplierContent(input.content), currency: null };
  }
  const currency = text(input.currency, /^[A-Z]{3}$/);
  if (!isGovernedCurrency(currency)) invalidProcurement();
  return { content: orderContent(input.content, currency), currency };
}
