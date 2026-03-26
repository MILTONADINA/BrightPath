/**
 * AccessibleTable Component
 * Enhanced table with keyboard navigation support
 */

import * as React from "react";
import { useRef, useEffect } from "react";
import { Table, type TableProps } from "./table";
import { makeTableNavigable } from "@/lib/accessibility/keyboard-navigation";
import { Box, Typography } from "@mui/material";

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
      if (tableRef.current !== node) {
        (tableRef as React.MutableRefObject<HTMLTableElement | null>).current = node;
      }
      if (typeof ref === 'function') {
        ref(node);
      }
    };

    useEffect(() => {
      if (keyboardNavigable && tableRef.current) {
        const cleanup = makeTableNavigable(tableRef.current);
        return cleanup;
      }
    }, [keyboardNavigable]);

    return (
      <Box sx={{ position: "relative", width: "100%", overflow: "auto" }}>
        {caption && (
          <Typography
            component="span"
            sx={{
              position: "absolute",
              width: 1,
              height: 1,
              p: 0,
              m: -1,
              overflow: "hidden",
              clip: "rect(0, 0, 0, 0)",
              whiteSpace: "nowrap",
              borderWidth: 0,
            }}
          >
            {caption}
          </Typography>
        )}
        {description && (
          <Typography
            component="span"
            id="table-description"
            sx={{
              position: "absolute",
              width: 1,
              height: 1,
              p: 0,
              m: -1,
              overflow: "hidden",
              clip: "rect(0, 0, 0, 0)",
              whiteSpace: "nowrap",
              borderWidth: 0,
            }}
          >
            {description}
          </Typography>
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
      </Box>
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
