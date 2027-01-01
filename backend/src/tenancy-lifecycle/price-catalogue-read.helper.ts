import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PriceCatalogueVersionDto } from './dto/price-catalogue.dto';

/** One row per draft, with its publication when a second operator made one. */
export const priceCatalogueVersions = Prisma.sql`
  SELECT d.id, d.kind, d.item_key AS key, d.version, d.action, d.name, d.description,
    d.unit, d.price::text AS price, d.currency,
    (SELECT coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
        'label', l.label, 'min_units', l.min_units, 'max_units', l.max_units,
        'amount', l.amount::text, 'rate', l.rate::text)) ORDER BY l.position), '[]'::jsonb)
      FROM public.plan_catalogue_version_lines l WHERE l.version_id = d.id) AS lines,
    NOT EXISTS (SELECT FROM public.plan_catalogue_versions newer WHERE newer.kind = d.kind
      AND newer.item_key = d.item_key AND newer.version > d.version) AS latest,
    d.reason, d.drafted_by, d.drafted_at, p.published_by, p.published_at
  FROM public.plan_catalogue_versions d
  LEFT JOIN public.plan_catalogue_versions p ON p.state = 'PUBLISHED'
    AND p.kind = d.kind AND p.item_key = d.item_key AND p.version = d.version
  WHERE d.state = 'DRAFT'`;

export async function loadPriceCatalogueVersion(
  db: Pick<Prisma.TransactionClient, '$queryRaw'>,
  id: string,
): Promise<PriceCatalogueVersionDto> {
  const [row] = await db.$queryRaw<PriceCatalogueVersionDto[]>(
    Prisma.sql`${priceCatalogueVersions} AND d.id = ${id}::uuid`,
  );
  if (!row) throw new NotFoundException('SAAS.CATALOGUE.NOT_FOUND');
  return row;
}
