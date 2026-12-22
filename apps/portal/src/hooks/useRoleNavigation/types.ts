/**
 * Role Navigation types
 */

import type { SvgIconComponent } from "@mui/icons-material";

export interface NavItem {
  label: string;
  href: string;
  icon: SvgIconComponent;
  badge?: string | number;
  /** Explicit atomic operation for entries independent of a legacy role home. */
  operationId?: string;
  children?: NavItem[];
}

export interface DashboardTile {
  label: string;
  value: string | number;
  change?: string;
  icon: SvgIconComponent;
  href?: string;
  color: string;
}

export type AddItemFn = (item: NavItem) => void;
export type CanAccessRouteFn = (route: string) => boolean;
