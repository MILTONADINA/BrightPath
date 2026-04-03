import * as React from "react";
import MuiTable from "@mui/material/Table";
import MuiTableBody from "@mui/material/TableBody";
import MuiTableCell from "@mui/material/TableCell";
import MuiTableFooter from "@mui/material/TableFooter";
import MuiTableHead from "@mui/material/TableHead";
import MuiTableRow from "@mui/material/TableRow";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";

// ─── Table ──────────────────────────────────────────────────────────────────

export type TableProps = React.ComponentPropsWithoutRef<typeof MuiTable> & {
  className?: string;
  /** Accessible caption for screen readers (rendered visually hidden) */
  caption?: string;
};

const Table = React.forwardRef<HTMLTableElement, TableProps>(
  ({ className, sx, caption, children, ...props }, ref) => (
    <Box sx={{ position: "relative", width: "100%", overflow: "auto" }}>
      <MuiTable
        ref={ref}
        className={className}
        sx={{ width: "100%", captionSide: "bottom", fontSize: "0.875rem", ...sx }}
        {...props}
      >
        {caption && (
          <Box
            component="caption"
            sx={{
              position: "absolute",
              width: 1,
              height: 1,
              padding: 0,
              margin: -1,
              overflow: "hidden",
              clip: "rect(0,0,0,0)",
              whiteSpace: "nowrap",
              border: 0,
            }}
          >
            {caption}
          </Box>
        )}
        {children}
      </MuiTable>
    </Box>
  ),
);
Table.displayName = "Table";

// ─── TableHeader ─────────────────────────────────────────────────────────────

export type TableHeaderProps = React.ComponentPropsWithoutRef<typeof MuiTableHead> & {
  className?: string;
};

const TableHeader = React.forwardRef<HTMLTableSectionElement, TableHeaderProps>(
  ({ className, ...props }, ref) => (
    <MuiTableHead ref={ref} className={className} {...props} />
  ),
);
TableHeader.displayName = "TableHeader";

// ─── TableBody ───────────────────────────────────────────────────────────────

export type TableBodyProps = React.ComponentPropsWithoutRef<typeof MuiTableBody> & {
  className?: string;
};

const TableBody = React.forwardRef<HTMLTableSectionElement, TableBodyProps>(
  ({ className, ...props }, ref) => (
    <MuiTableBody ref={ref} className={className} {...props} />
  ),
);
TableBody.displayName = "TableBody";

// ─── TableFooter ─────────────────────────────────────────────────────────────

export type TableFooterProps = React.ComponentPropsWithoutRef<typeof MuiTableFooter> & {
  className?: string;
};

const TableFooter = React.forwardRef<HTMLTableSectionElement, TableFooterProps>(
  ({ className, sx, ...props }, ref) => (
    <MuiTableFooter
      ref={ref}
      className={className}
      sx={{ borderTop: "1px solid", borderColor: "divider", fontWeight: 500, ...sx }}
      {...props}
    />
  ),
);
TableFooter.displayName = "TableFooter";

// ─── TableRow ────────────────────────────────────────────────────────────────

export type TableRowProps = React.ComponentPropsWithoutRef<typeof MuiTableRow> & {
  className?: string;
};

const TableRow = React.forwardRef<HTMLTableRowElement, TableRowProps>(
  ({ className, sx, ...props }, ref) => (
    <MuiTableRow
      ref={ref}
      className={className}
      sx={{
        borderBottom: "1px solid",
        borderColor: "divider",
        transition: "background-color 200ms, box-shadow 200ms",
        "&:hover": { backgroundColor: "action.hover" },
        "&[data-state=selected]": { backgroundColor: "action.selected" },
        ...sx,
      }}
      {...props}
    />
  ),
);
TableRow.displayName = "TableRow";

// ─── TableHead ───────────────────────────────────────────────────────────────

export type TableHeadProps = React.ComponentPropsWithoutRef<typeof MuiTableCell> & {
  className?: string;
};

const TableHead = React.forwardRef<HTMLTableCellElement, TableHeadProps>(
  ({ className, sx, ...props }, ref) => (
    <MuiTableCell
      ref={ref}
      component="th"
      className={className}
      sx={{
        height: { xs: 40, sm: 48 },
        px: { xs: 1, sm: 2 },
        textAlign: "left",
        verticalAlign: "middle",
        fontWeight: 500,
        color: "text.secondary",
        fontSize: { xs: "0.75rem", sm: "0.875rem" },
        ...sx,
      }}
      {...props}
    />
  ),
);
TableHead.displayName = "TableHead";

// ─── TableCell ───────────────────────────────────────────────────────────────

export type TableCellProps = React.ComponentPropsWithoutRef<typeof MuiTableCell> & {
  className?: string;
};

const TableCell = React.forwardRef<HTMLTableCellElement, TableCellProps>(
  ({ className, sx, ...props }, ref) => (
    <MuiTableCell
      ref={ref}
      className={className}
      sx={{
        p: { xs: 1, sm: 2 },
        verticalAlign: "middle",
        fontSize: { xs: "0.75rem", sm: "0.875rem" },
        fontVariantNumeric: "tabular-nums",
        ...sx,
      }}
      {...props}
    />
  ),
);
TableCell.displayName = "TableCell";

// ─── TableCaption ────────────────────────────────────────────────────────────

export type TableCaptionProps = React.HTMLAttributes<HTMLTableCaptionElement> & {
  className?: string;
};

const TableCaption = React.forwardRef<HTMLTableCaptionElement, TableCaptionProps>(
  ({ className, children, ...props }, ref) => (
    <caption ref={ref} className={className} {...props}>
      <Typography
        component="span"
        variant="body2"
        sx={{ color: "text.secondary", mt: 2, display: "block" }}
      >
        {children}
      </Typography>
    </caption>
  ),
);
TableCaption.displayName = "TableCaption";

export {
  Table,
  TableHeader,
  TableBody,
  TableFooter,
  TableHead,
  TableRow,
  TableCell,
  TableCaption,
};
