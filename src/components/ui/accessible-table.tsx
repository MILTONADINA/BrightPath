/**
 * AccessibleTable Component
 * Enhanced table with keyboard navigation support
 */

import * as React from "react";
import { useRef, useEffect } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableFooter, TableCaption, type TableProps } from "./table";
import { makeTableNavigable } from "@/lib/accessibility/keyboard-navigation";

interface AccessibleTableProps extends TableProps {
  /** Enable keyboard navigation (arrow keys) */
  keyboardNavigable?: boolean;
  /** Table caption for screen readers */
  caption?: string;
  /** Table description for screen readers */
  description?: string;
}

export const AccessibleTable = React.forwardRef<HTMLTableElement, AccessibleTableProps>(
  ({ keyboardNavigable = true, caption, description, className, children, ...props }, ref) => {
    const tableRef = useRef<HTMLTableElement>(null);
    const combinedRef = (node: HTMLTableElement | null) => {
      tableRef.current = node;
      if (typeof ref === 'function') {
        ref(node);
      } else if (ref) {
        (ref as React.MutableRefObject<HTMLTableElement | null>).current = node;
      }
    };

    useEffect(() => {
      if (keyboardNavigable && tableRef.current) {
        const cleanup = makeTableNavigable(tableRef.current);
        return cleanup;
      }
    }, [keyboardNavigable]);

    return (
      <div className="relative w-full overflow-auto">
        {caption && (
          <caption className="sr-only">{caption}</caption>
        )}
        {description && (
          <div className="sr-only" id="table-description">{description}</div>
        )}
        <Table
          ref={combinedRef}
          className={className}
          role="grid"
          aria-describedby={description ? "table-description" : undefined}
          {...props}
        >
          {children}
        </Table>
      </div>
    );
  }
);

AccessibleTable.displayName = "AccessibleTable";

// Re-export all table components
export {
  TableHeader,
  TableBody,
  TableFooter,
  TableHead,
  TableRow,
  TableCell,
  TableCaption,
} from "./table";

