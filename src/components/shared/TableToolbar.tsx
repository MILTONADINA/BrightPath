/**
 * TableToolbar Component
 * Consistent toolbar for tables with actions and filters
 */

import { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface TableToolbarProps {
  title?: string;
  search?: ReactNode;
  filters?: ReactNode;
  actions?: ReactNode;
  className?: string;
}

export function TableToolbar({
  title,
  search,
  filters,
  actions,
  className,
}: TableToolbarProps) {
  return (
    <div
      className={cn(
        "flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 sm:gap-6 p-4 sm:p-6 border-b",
        className
      )}
    >
      {title && (
        <h2 className="text-xl sm:text-2xl font-semibold">{title}</h2>
      )}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 sm:gap-4 flex-1 sm:justify-end">
        {search && <div className="w-full sm:w-auto">{search}</div>}
        {filters && <div className="flex items-center gap-2">{filters}</div>}
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </div>
    </div>
  );
}

