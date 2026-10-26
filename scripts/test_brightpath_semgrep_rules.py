#!/usr/bin/env python3
"""Behavior and mutation tests for BrightPath's hand-written Semgrep rules.

The fingerprint ratchet proves that known findings do not grow; it cannot prove
that a rule still reaches its declared surface or matches its own falsification
shape.  This suite supplies positive and negative canaries for those semantics.

INV-CONC-037: the brightpath-no-queryraw-void-function cases here are the
canary for that clause; gate [30] in scripts/ci-local-gates.sh and the
"Prove BrightPath Semgrep rules can fail" step of
.github/workflows/code-quality-gates.yml run this file.
"""

from __future__ import annotations

from collections import defaultdict
import json
from pathlib import Path
import shutil
import subprocess
import tempfile


ROOT = Path(__file__).resolve().parents[1]
CONFIG = ROOT / ".claude/semgrep/brightpath-invariants.yml"

ZOD_ERROR_FIXTURE = """\
import { z, ZodError } from 'zod';
export function guarded(error: unknown) {
  if (error instanceof z.ZodError) {
    return error.errors;
  }
}
export function typed(error: ZodError) { return error.errors; }
export function parsed(schema: any, input: unknown) {
  const result = schema.safeParse(input);
  if (!result.success) return result.error.errors;
}
export function bare(error: unknown) {
  if (error instanceof ZodError) {
    return error.errors;
  }
}
export function corrected(error: ZodError) { return error.issues; }
export function business(error: { errors: string[] }) { return error.errors; }
"""


PORTAL_FIXTURE = """\
export function probe(client: any, invoice: any) {
  const safe = Array.from([1, 2]);
  const forbidden = client.from('invoices');
  const amount: number = parseFloat(invoice.amount);
  const overdue = new Date(invoice.due_date) < new Date();
  const timestamp = new Date(invoice.created_at) < new Date();
  return { safe, forbidden, amount, overdue, timestamp };
}
"""

PORTAL_MONEY_ALIAS_FIXTURE = """\
export function normalizeMoneyInput(value: string) {
  const numericValue = parseFloat(value) || 0;
  return { amount: numericValue };
}
export function installmentPreview(totalAmount: string, installmentsCount: number) {
  return (Number(totalAmount) / installmentsCount).toFixed(2);
}
export function attendanceTotal(total: string) {
  return Number(total);
}
export function unsafeForecast(value: string) {
  const forecastRevenue = exactMoneyDisplayNumber(value) ?? 0;
  return Math.round(forecastRevenue * 1.1);
}
export function safeChart(value: string) {
  return { value: exactMoneyDisplayNumber(value) };
}
export function dimensionlessRate(collectionRate: number) {
  return Math.round(collectionRate * 10) / 10;
}
export function optionalYear(value: string | null) {
  return value === null ? undefined : Number(value);
}
export function invoiceCount(row: { total_invoices: unknown }) {
  return Number(row.total_invoices) || 0;
}
"""

RAW_SQL_FIXTURE = """\
import { Prisma } from '@prisma/client';
export async function probe(db: any, tx: any, name: string, id: string, parts: TemplateStringsArray) {
  await db.$queryRawUnsafe('SELECT 1');
  await db.$queryRawUnsafe('SELECT $1', id);
  await db.$queryRawUnsafe(`SELECT ${name}`);
  await db.$executeRawUnsafe('DELETE FROM t WHERE id = ' + id);
  await db.$executeRawUnsafe(name);
  const a = Prisma.raw('FOR UPDATE');
  const b = Prisma.raw(assertSafeIdentifier(name, 'table'));
  const c = Prisma.raw(`public.${assertSafeIdentifier(name, 'table')}`);
  const d = Prisma.raw(`public.${name}`);
  const e = Prisma.raw(name);
  const f = Prisma.raw('a' + name);
  const g = Prisma.raw(`${assertSafeIdentifier(name, 'table')}.${name}`);
  const h = Prisma.sql`SELECT ${id}`;
  const i = Prisma.sql(parts, id);
  await tx.$queryRaw`SELECT ${id}`;
  await tx.$queryRaw(`SELECT ${name}`);
  await tx.$queryRaw(Prisma.sql`SELECT ${id}`);
  await tx.$executeRaw('A' + name);
  return [a, b, c, d, e, f, g, h, i];
}
"""

GENERATED_DATABASE_FIXTURE = """\
export type GeneratedRow = {
  amount: number | null;
};
"""

BACKEND_FIXTURE = """\
@Controller('probe')
export class OddNamedRoutes {
 bad() { return { success: false }; }
}
export class ProbeService {
 constructor(private readonly prisma: any) {}
 async probe(tenantId: string, dto: any) {
  await prisma.students.findMany({ where: { tenant_id: tenantId }, take: 10 });
  await prisma.students.findMany({ where: { id: 'foreign' }, take: 10 });
  await prisma.students.updateMany({ where: { tenant_id: tenantId }, data: { status: 'ok' } });
  await prisma.students.updateMany({ where: { id: 'foreign' }, data: { status: 'bad' } });
  await prisma.students.create({ data: { tenant_id: tenantId, first_name: 'safe' } });
  await prisma.students.create({ data: { first_name: 'foreign' } });
  await prisma.tenants.findMany({ where: { id: 'platform' }, take: 10 });
  await this.prisma.students.findFirst({ where: { id: 'foreign' } });
  await this.prisma.students.findFirst({ where: { id: 'safe', tenant_id: tenantId } });
  const writeBoundary = new Date(dto.due_date);
  const utcToday = new Date().toISOString().slice(0, 10);
  return { writeBoundary, utcToday };
 }
}
export async function aliasProbe(tenantId: string, client: any) {
 await client.students.findFirst({ where: { id: 'foreign-alias' } });
 await client.students.findFirst({ where: { id: 'safe-alias', tenant_id: tenantId } });
}
"""

EDGE_FIXTURE = """\
export function settle(row: any) {
  const total_amount: number = parseFloat(row.total_amount);
  return total_amount;
}
"""

MONEY_CONTEXT_FIXTURE = """\
export function decodeExactBoundary(value: string) {
  const parsed = Number(value);
  const exponent = Number(value); // justified: dimensionless fixture control
  return { parsed, exponent };
}
"""

ANALYTICS_MONEY_ROOT_FIXTURE = """\
export function publishMoney(totalInvoiced: any, value: any) {
  const revenue = value.toNumber();
  return {
    totalInvoiced: totalInvoiced.toNumber(),
    revenue,
  };
}
"""

COST_CONTEXT_FIXTURE = """\
export function projectCost(value: string) {
  const projected = Number(value);
  return projected;
}
"""

REVENUE_CONTEXT_FIXTURE = """\
export function projectRevenue(value: string) {
  const projected = Math.round(Number(value));
  return projected;
}
"""

FINANCE_CONTEXT_FIXTURE = """\
export function decodeFinanceValue(value: string) {
  const decoded = Number(value);
  return decoded;
}
"""

VOID_LOCK_FIXTURE = """\
export async function probe(tx: any, key: string, ms: number) {
  await tx.$queryRaw(Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`);
  await tx.$queryRaw(Prisma.sql`SELECT pg_advisory_xact_lock_shared(1)`);
  await tx.$queryRaw`SELECT pg_advisory_lock(1)`;
  await tx.$queryRaw`SELECT pg_advisory_lock_shared(1)`;
  await tx.$queryRaw`SELECT pg_advisory_unlock_all()`;
  await tx.$queryRaw`SELECT pg_catalog.pg_advisory_xact_lock(1)`;
  await tx.$queryRaw`SELECT public.pg_advisory_xact_lock(1)`;
  await tx.$queryRawUnsafe('SELECT pg_notify($1, $2)', 'c', 'm');
  await tx.$queryRaw`SELECT pg_sleep(1)`;
  await tx.$queryRaw`SELECT pg_sleep_for('1 second')`;
  await tx.$queryRaw`SELECT pg_sleep_until('tomorrow')`;
  await tx.$queryRaw<void>`SELECT pg_advisory_xact_lock(1)`;
  await tx.$queryRaw`SELECT "pg_advisory_xact_lock"(1)`;
  await tx.$queryRaw`SELECT "pg_catalog"."pg_advisory_xact_lock"(1)`;
  await tx.$queryRaw`/* c */ SELECT pg_advisory_xact_lock(1)`;
  await tx.$executeRaw(Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`);
  await tx.$queryRaw`WITH x AS MATERIALIZED (SELECT pg_advisory_xact_lock(1)) SELECT 1 AS ok FROM (SELECT 1) t CROSS JOIN x`;
  await tx.$queryRaw`SELECT pg_try_advisory_xact_lock(1) AS locked`;
  await tx.$queryRaw`-- c
    SELECT pg_advisory_xact_lock(1)`;
  await tx.$queryRaw`SELECT * FROM pg_advisory_xact_lock(1)`;
  await tx.$queryRaw`SELECT (pg_advisory_xact_lock(1))`;
  await tx.$queryRaw`SELECT ALL pg_advisory_xact_lock(1)`;
  await tx.$queryRaw(Prisma.raw('SELECT pg_advisory_xact_lock(1)'));
  await tx.$queryRaw`SELECT 1, pg_sleep(1)`;
  await tx.$queryRaw`SELECT pg_catalog . pg_advisory_xact_lock(1)`;
  await tx.$queryRawUnsafe('SELECT\\tpg_advisory_xact_lock(1)');
  await tx.$queryRaw`select PG_SLEEP(1)`;
  await tx.$queryRawUnsafe('\\tSELECT pg_sleep(1)');
  await tx.$queryRawUnsafe(\"SELECT pg_notify('c', 'm')\");
  await tx.$queryRaw`SELECT 1 AS ok FROM my_pg_sleep(1)`;
  await tx.$queryRaw('SELECT 1'); await tx.$executeRaw`SELECT pg_sleep(1)`;
  await tx.$executeRaw(Prisma.raw('SELECT pg_sleep(1)'));
}
"""


def run_fixture(config: str) -> list[dict]:
    with tempfile.TemporaryDirectory(prefix="brightpath-semgrep-rules-") as directory:
        root = Path(directory)
        config_path = root / ".claude/semgrep/brightpath-invariants.yml"
        config_path.parent.mkdir(parents=True)
        config_path.write_text(config, encoding="utf-8")

        fixtures = {
            "apps/portal/src/lib/validation-fixture.ts": ZOD_ERROR_FIXTURE,
            "apps/portal/src/pages/primary/HomeworkTracker.tsx": PORTAL_FIXTURE,
            "apps/portal/src/components/forms/MoneyAlias.tsx": PORTAL_MONEY_ALIAS_FIXTURE,
            "backend/src/probe.service.ts": BACKEND_FIXTURE,
            "backend/src/probe-raw-sql.helper.ts": RAW_SQL_FIXTURE,
            "supabase/functions/probe/index.ts": EDGE_FIXTURE,
            "backend/src/probe-lock.service.ts": VOID_LOCK_FIXTURE,
            "backend/src/probe-invoice.helper.ts": MONEY_CONTEXT_FIXTURE,
            "backend/src/analytics/probe-data.helper.ts": ANALYTICS_MONEY_ROOT_FIXTURE,
            "backend/src/admin/admin-cost-metrics.service.ts": COST_CONTEXT_FIXTURE,
            "backend/src/finance/summary-projection.helper.ts": FINANCE_CONTEXT_FIXTURE,
            "apps/portal/src/lib/probe-invoice.ts": MONEY_CONTEXT_FIXTURE,
            "apps/portal/src/pages/platform/RevenueProjection.tsx": REVENUE_CONTEXT_FIXTURE,
            "apps/portal/src/lib/LabProjection.ts": FINANCE_CONTEXT_FIXTURE,
            "apps/portal/src/types/database.types.ts": GENERATED_DATABASE_FIXTURE,
            "supabase/functions/probe/invoice-amounts.ts": MONEY_CONTEXT_FIXTURE,
            "supabase/functions/tax-report/index.ts": FINANCE_CONTEXT_FIXTURE,
        }
        for relative, source in fixtures.items():
            path = root / relative
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(source, encoding="utf-8")

        completed = subprocess.run(
            [
                "semgrep",
                "scan",
                "--disable-version-check",
                "--metrics=off",
                "--no-git-ignore",
                "--experimental",
                "--project-root",
                ".",
                "--config",
                ".claude/semgrep/brightpath-invariants.yml",
                "backend/src",
                "apps/portal/src",
                "supabase/functions",
                "--json",
            ],
            cwd=root,
            text=True,
            capture_output=True,
            timeout=90,
            check=False,
        )
        if completed.returncode not in (0, 1):
            raise AssertionError(
                f"Semgrep fixture scan failed ({completed.returncode}):\n{completed.stderr}"
            )
        try:
            report = json.loads(completed.stdout)
        except json.JSONDecodeError as error:
            raise AssertionError(f"Semgrep emitted invalid JSON: {completed.stdout[:500]}") from error
        errors = report.get("errors", [])
        if errors:
            raise AssertionError(f"Semgrep config/parse errors: {errors}")
        return report.get("results", [])


def identities(results: list[dict]) -> dict[str, set[tuple[str, int]]]:
    found: dict[str, set[tuple[str, int]]] = defaultdict(set)
    for result in results:
        rule = result["check_id"].rsplit(".", 1)[-1]
        found[rule].add((result["path"], result["start"]["line"]))
    return found


def behavior_failures(config: str) -> list[str]:
    found = identities(run_fixture(config))
    failures: list[str] = []

    expected = {
        "brightpath-no-obsolete-zod-errors": {
            ("apps/portal/src/lib/validation-fixture.ts", line)
            for line in (4, 7, 10, 14)
        },
        "brightpath-no-supabase-from-in-clients": {
            ("apps/portal/src/pages/primary/HomeworkTracker.tsx", 3),
        },
        "brightpath-no-parsefloat-on-money": {
            ("apps/portal/src/pages/primary/HomeworkTracker.tsx", 4),
            ("supabase/functions/probe/index.ts", 2),
        },
        "brightpath-no-float-money": {
            ("apps/portal/src/pages/primary/HomeworkTracker.tsx", 4),
        },
        "brightpath-no-parsefloat-in-money-context": {
            ("apps/portal/src/components/forms/MoneyAlias.tsx", 2),
        },
        "brightpath-no-ieee-money-conversion": {
            ("apps/portal/src/components/forms/MoneyAlias.tsx", 6),
            ("backend/src/analytics/probe-data.helper.ts", 2),
            ("backend/src/analytics/probe-data.helper.ts", 4),
        },
        "brightpath-no-ieee-conversion-in-money-context": {
            ("backend/src/probe-invoice.helper.ts", 2),
            ("backend/src/admin/admin-cost-metrics.service.ts", 2),
            ("backend/src/finance/summary-projection.helper.ts", 2),
            ("apps/portal/src/lib/probe-invoice.ts", 2),
            ("apps/portal/src/pages/platform/RevenueProjection.tsx", 2),
            ("apps/portal/src/lib/LabProjection.ts", 2),
            ("supabase/functions/probe/invoice-amounts.ts", 2),
            ("supabase/functions/tax-report/index.ts", 2),
        },
        "brightpath-no-money-arithmetic-after-display-conversion": {
            ("apps/portal/src/components/forms/MoneyAlias.tsx", 13),
        },
        "brightpath-no-money-storage-after-display-conversion": {
            ("apps/portal/src/components/forms/MoneyAlias.tsx", 12),
        },
        "brightpath-no-instant-conversion-of-db-calendar-day": {
            ("apps/portal/src/pages/primary/HomeworkTracker.tsx", 5),
            ("backend/src/probe.service.ts", 18),
        },
        "brightpath-tenant-scope-on-service-id-lookups": {
            ("backend/src/probe.service.ts", 15),
            ("backend/src/probe.service.ts", 23),
        },
        "brightpath-no-success-false-200-in-controllers": {
            ("backend/src/probe.service.ts", 3),
        },
        "brightpath-no-dynamic-unsafe-raw-sql": {
            ("backend/src/probe-raw-sql.helper.ts", line) for line in (5, 6, 7)
        },
        "brightpath-no-unguarded-prisma-raw": {
            ("backend/src/probe-raw-sql.helper.ts", line) for line in (11, 12, 13, 14)
        },
        "brightpath-no-built-prisma-sql-text": {
            ("backend/src/probe-raw-sql.helper.ts", line) for line in (16, 18, 20)
        },
        "brightpath-no-queryraw-void-function": {
            ("backend/src/probe-lock.service.ts", line)
            for line in tuple(range(2, 17)) + (20,) + tuple(range(22, 32))
        },
    }
    for rule, required in expected.items():
        missing = required - found.get(rule, set())
        if missing:
            failures.append(f"{rule} missed positive canaries: {sorted(missing)}")

    forbidden = {
        "brightpath-no-obsolete-zod-errors": {
            ("apps/portal/src/lib/validation-fixture.ts", line)
            for line in (17, 18)
        },
        "brightpath-no-supabase-from-in-clients": {
            ("apps/portal/src/pages/primary/HomeworkTracker.tsx", 2),
        },
        "brightpath-no-instant-conversion-of-db-calendar-day": {
            ("apps/portal/src/pages/primary/HomeworkTracker.tsx", 6),
            ("backend/src/probe.service.ts", 17),
        },
        "brightpath-tenant-scope-on-service-id-lookups": {
            ("backend/src/probe.service.ts", 16),
            ("backend/src/probe.service.ts", 24),
        },
        "brightpath-no-ieee-money-conversion": {
            ("apps/portal/src/components/forms/MoneyAlias.tsx", 9),
            ("apps/portal/src/components/forms/MoneyAlias.tsx", 19),
            ("apps/portal/src/components/forms/MoneyAlias.tsx", 22),
            ("apps/portal/src/components/forms/MoneyAlias.tsx", 25),
        },
        "brightpath-no-float-money": {
            ("apps/portal/src/types/database.types.ts", 2),
        },
        "brightpath-no-ieee-conversion-in-money-context": {
            ("backend/src/probe-invoice.helper.ts", 3),
            ("apps/portal/src/lib/probe-invoice.ts", 3),
            ("supabase/functions/probe/invoice-amounts.ts", 3),
        },
        "brightpath-no-money-arithmetic-after-display-conversion": {
            ("apps/portal/src/components/forms/MoneyAlias.tsx", 16),
        },
        "brightpath-no-dynamic-unsafe-raw-sql": {
            ("backend/src/probe-raw-sql.helper.ts", line) for line in (3, 4)
        },
        "brightpath-no-unguarded-prisma-raw": {
            ("backend/src/probe-raw-sql.helper.ts", line) for line in (8, 9, 10)
        },
        "brightpath-no-built-prisma-sql-text": {
            ("backend/src/probe-raw-sql.helper.ts", line) for line in (15, 17, 19)
        },
        "brightpath-no-queryraw-void-function": {
            ("backend/src/probe-lock.service.ts", line)
            for line in (17, 18, 19, 32, 33, 34)
        },
    }
    for rule, rejected in forbidden.items():
        bad = rejected & found.get(rule, set())
        if bad:
            failures.append(f"{rule} matched negative canaries: {sorted(bad)}")
    return failures


def main() -> int:
    if not shutil.which("semgrep"):
        print("FAIL: semgrep is required for invariant-rule mutation tests")
        return 1

    config = CONFIG.read_text(encoding="utf-8")
    failures: list[str] = []
    failures.extend(behavior_failures(config))

    # Mutation proofs: recreate the exact blind spots from L21 and prove the
    # fixture oracle rejects each one. These are not textual snapshot tests;
    # every mutation is passed through the real Semgrep engine.
    mutations = {
        "obsolete validator property guard removed": config.replace(
            "  - id: brightpath-no-obsolete-zod-errors",
            "  - id: brightpath-disabled-obsolete-zod-errors",
            1,
        ),
        "literal Supabase receiver": config.replace(
            "- pattern: $CLIENT.from(...)", "- pattern: supabase.from(...)", 1
        ),
        "backend-only parseFloat surface": config.replace(
            'include: ["backend/src", "apps/portal/src", "supabase/functions"]',
            'include: ["backend/src"]',
            1,
        ),
        "Homework exclusion": config.replace(
            '        - "**/pages/hod/DepartmentDelegations.tsx"',
            '        - "**/pages/hod/DepartmentDelegations.tsx"\n'
            '        - "**/pages/primary/HomeworkTracker.tsx"',
            1,
        ),
        "service IDOR detector removed": config.replace(
            "  - id: brightpath-tenant-scope-on-service-id-lookups",
            "  - id: brightpath-disabled-tenant-scope-on-service-id-lookups",
            1,
        ),
        "literal Prisma receiver": config.replace(
            "$CLIENT.$MODEL.findFirst", "this.prisma.$MODEL.findFirst", 1
        ),
        "controller filename scope": config.replace(
            '      include: ["backend/src"]\n      exclude:\n        - "*.spec.ts"',
            '      include: ["backend/src/**/*.controller.ts"]\n      exclude:\n        - "*.spec.ts"',
            1,
        ),
        "generic money alias detector removed": config.replace(
            "  - id: brightpath-no-parsefloat-in-money-context",
            "  - id: brightpath-disabled-parsefloat-in-money-context",
            1,
        ),
        "IEEE money detector removed": config.replace(
            "  - id: brightpath-no-ieee-money-conversion",
            "  - id: brightpath-disabled-ieee-money-conversion",
            1,
        ),
        "money-context IEEE detector removed": config.replace(
            "  - id: brightpath-no-ieee-conversion-in-money-context",
            "  - id: brightpath-disabled-ieee-conversion-in-money-context",
            1,
        ),
        "cost-context path removed": config.replace(
            '        - "backend/src/**/*cost*.ts"',
            '        - "backend/src/**/*disabled-cost*.ts"',
            2,
        ),
        "finance-context path removed": config.replace(
            '        - "backend/src/**/*finance*.ts"',
            '        - "backend/src/**/*disabled-finance*.ts"',
            2,
        ).replace(
            '        - "backend/src/**/*finance*/**/*.ts"',
            '        - "backend/src/**/*disabled-finance*/**/*.ts"',
            2,
        ),
        "revenue projection root removed": config.replace("|[Rr]evenue", ""),
        "display-money taint detector removed": config.replace(
            "  - id: brightpath-no-money-arithmetic-after-display-conversion",
            "  - id: brightpath-disabled-money-arithmetic-after-display-conversion",
            1,
        ),
        "display-money storage detector removed": config.replace(
            "  - id: brightpath-no-money-storage-after-display-conversion",
            "  - id: brightpath-disabled-money-storage-after-display-conversion",
            1,
        ),
        "counter token suppresses money conversion": config.replace(
            "      - pattern-not-regex: 'justified:'\n\n"
            "  - id: brightpath-no-parsefloat-in-money-context",
            "      - pattern-not-regex: "
            "'\\b\\w*(Count|Records|Students|Items|Days|Months)\\b'\n"
            "      - pattern-not-regex: 'justified:'\n\n"
            "  - id: brightpath-no-parsefloat-in-money-context",
            1,
        ),
        "unsafe raw SQL detector removed": config.replace(
            "  - id: brightpath-no-dynamic-unsafe-raw-sql",
            "  - id: brightpath-disabled-dynamic-unsafe-raw-sql",
            1,
        ),
        "Prisma.raw detector removed": config.replace(
            "  - id: brightpath-no-unguarded-prisma-raw",
            "  - id: brightpath-disabled-unguarded-prisma-raw",
            1,
        ),
        "built Prisma.sql detector removed": config.replace(
            "  - id: brightpath-no-built-prisma-sql-text",
            "  - id: brightpath-disabled-built-prisma-sql-text",
            1,
        ),
        "interpolation guard check disabled": config.replace(
            "regex: '^(?!assertSafeIdentifier\\()'", "regex: '^(?!)'", 1
        ),
        "identifier guard no longer exempts Prisma.raw": config.replace(
            "          - pattern-not: Prisma.raw(assertSafeIdentifier(...))\n", "", 1
        ),
        "void-function detector removed": config.replace(
            "  - id: brightpath-no-queryraw-void-function",
            "  - id: brightpath-disabled-queryraw-void-function",
            1,
        ),
        "shared advisory lock variants dropped": config.replace(
            "(?:_shared)?", "", 1
        ),
        "plain pg_advisory_lock dropped": config.replace(
            "advisory_(?:xact_)?lock(?:_shared)?",
            "advisory_xact_lock(?:_shared)?",
            1,
        ),
        "pg_notify dropped": config.replace("|notify|", "|", 1),
        "plain pg_sleep dropped": config.replace(
            "sleep(?:_for|_until)?", "sleep(?:_for|_until)", 1
        ),
        "pg_sleep_until dropped": config.replace(
            "sleep(?:_for|_until)?", "sleep(?:_for)?", 1
        ),
        "queryRaw generic <void> dropped": config.replace(
            "(?:<[^(`]*>)?", "", 1
        ),
        "leading block comment dropped": config.replace(
            r"(?:\s|\\[trn]|/\*[\s\S]*?\*/|--[^\n]*(?:\n|$))*SELECT",
            r"(?:\s|\\[trn])*SELECT",
            1,
        ),
        "escaped whitespace after quote dropped": config.replace(
            r"\\[trn]|", "", 1
        ),
        "projection skip after SELECT dropped": config.replace(
            r"SELECT\b(?:(?!\1)[\s\S])*?(?:(?<![\w$])|(?<=\\[trn]))", r"SELECT\s+", 1
        ),
        "Prisma.raw wrapper dropped": config.replace(
            r"|raw\s*\(\s*", "", 1
        ),
        "Prisma.sql wrapper dropped": config.replace(
            r"(?:sql\s*|", r"(?:", 1
        ),
        "closing quote boundary dropped": config.replace(
            r"(?:(?!\1)[\s\S])*?", r"[\s\S]*?", 1
        ),
        "identifier boundary dropped": config.replace(
            r"(?:(?<![\w$])|(?<=\\[trn]))", "", 1
        ),
        "xact_ optional dropped": config.replace(
            "advisory_(?:xact_)?lock", "advisory_lock", 1
        ),
        "advisory_unlock_all dropped": config.replace(
            "|advisory_unlock_all", "", 1
        ),
        "sleep_for dropped": config.replace(
            "sleep(?:_for|_until)?", "sleep(?:_until)?", 1
        ),
        "queryRawUnsafe dropped": config.replace(
            "\\$queryRaw(?:Unsafe)?", "\\$queryRaw", 1
        ),
        "case-insensitivity dropped": config.replace(
            "pattern-regex: '(?i)", "pattern-regex: '", 1
        ),
        "line comment dropped": config.replace(
            r"|--[^\n]*(?:\n|$)", "", 2
        ),
    }
    for name, mutated in mutations.items():
        if mutated == config:
            failures.append(f"mutation setup did not alter config: {name}")
            continue
        if not behavior_failures(mutated):
            failures.append(f"mutation survived the behavior oracle: {name}")

    if failures:
        print("FAIL: BrightPath Semgrep rule behavior/mutation suite")
        for failure in failures:
            print(f"  {failure}")
        return 1
    print(
        f"PASS: Semgrep rule behavior + {len(mutations)} live mutation proofs "
        "(receiver alias, cross-surface parseFloat, calendar-day exclusion, "
        "service-layer IDOR, raw-SQL injection sinks; "
        "INV-CONC-037 void-function $queryRaw)"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
