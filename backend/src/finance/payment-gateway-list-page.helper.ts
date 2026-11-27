import { PrismaService } from '../prisma/prisma.service';
import {
  boundedCursorLimit,
  emptyCursorPage,
} from '../common/cursor-list-page.helper';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';

const GATEWAY_TYPES = ['stripe', 'mpesa', 'paypal', 'manual'] as const;
type GatewayType = (typeof GATEWAY_TYPES)[number];

const LIVE_ENVIRONMENTS = new Set(['live', 'production']);

type GatewayRow = {
  id: string;
  name: string;
  provider: string;
  environment: string | null;
  is_active: boolean | null;
  is_default: boolean | null;
  config_encrypted: string | null;
  created_at: Date | null;
};

function gatewayType(provider: string): GatewayType {
  const p = (provider ?? '').toLowerCase();
  return (GATEWAY_TYPES as readonly string[]).includes(p)
    ? (p as GatewayType)
    : 'manual';
}

export function paymentGatewayDto(r: GatewayRow) {
  const env = r.environment ?? 'sandbox';
  return {
    id: r.id,
    name: r.name,
    provider: r.provider,
    type: gatewayType(r.provider),
    environment: env,
    is_active: r.is_active ?? false,
    is_enabled: r.is_active ?? false,
    is_default: r.is_default ?? false,
    is_test_mode: !LIVE_ENVIRONMENTS.has(env),
    is_configured: !!(r.config_encrypted && r.config_encrypted.length > 0),
    created_at: r.created_at,
  };
}

/** Bounded array (INV-TRUTH-022): at most one page, no continuation. */
export async function paymentGatewaysBounded(
  prisma: PrismaService,
  tenantId: string,
) {
  const rows = await prisma.payment_gateways.findMany({
    where: { tenant_id: tenantId },
    orderBy: { created_at: 'desc' },
    take: boundedCursorLimit(),
  });
  return rows.map(paymentGatewayDto);
}

/** Cursor page of payment gateways: limit+1 rows, count, keyset cursor. */
export async function paymentGatewaysPage(
  prisma: PrismaService,
  tenantId: string | null,
  query: { limit?: number; after?: string },
) {
  const limit = boundedCursorLimit(query.limit);
  if (!tenantId) return emptyCursorPage(limit);
  const where = { tenant_id: tenantId };
  const rows = await prisma.payment_gateways.findMany({
    where,
    ...createdAtCursorArgs(decodeCreatedAtCursor(query.after)),
    take: limit + 1,
    orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
  });
  const total = await prisma.payment_gateways.count({ where });
  const page = toCursorPage(rows, limit, total);
  return { ...page, data: page.data.map(paymentGatewayDto) };
}
