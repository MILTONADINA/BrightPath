import type { StudentRanking } from "@/types/analytics";

interface StudentRankingCardProps {
  rankings: StudentRanking[];
  title?: string;
  description?: string;
}

/**
 * FR-001 / US-01.1: the platform MUST NOT display rank, class position or a
 * "top performers" ordering without its own separate accepted operation, and
 * none is accepted. This legacy card is therefore deny-by-default: it renders
 * nothing, whatever ranking data a caller passes in. Keep the props so existing
 * call sites compile; remove the call sites when the analytics page is
 * reworked.
 */
export function StudentRankingCard(_props: StudentRankingCardProps) {
  return null;
}
