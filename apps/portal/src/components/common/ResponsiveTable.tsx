import * as React from "react";
import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Typography from "@mui/material/Typography";
import useMediaQuery from "@mui/material/useMediaQuery";
import { useTheme } from "@mui/material/styles";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";

export interface Column<T = Record<string, unknown>> {
  /** Unique key that maps to a field on each row object */
  key: string;
  /** Column header label */
  label: string;
  /** Optional custom cell renderer */
  render?: (row: T, index: number) => React.ReactNode;
}

interface ResponsiveTableProps<T = Record<string, unknown>> {
  /** Column definitions */
  columns: Column<T>[];
  /** Data rows */
  rows: T[];
  /** Optional key extractor (defaults to index) */
  getRowKey?: (row: T, index: number) => string | number;
  /** Optional custom mobile card renderer — overrides default card layout */
  renderMobileCard?: (row: T, index: number) => React.ReactNode;
  /** Optional accessible caption for screen readers */
  caption?: string;
}

/**
 * Table that renders as a normal MUI Table on desktop (md+) and
 * as stacked Cards on mobile (xs-sm).
 */
export function ResponsiveTable<T extends Record<string, unknown>>({
  columns,
  rows,
  getRowKey,
  renderMobileCard,
  caption,
}: ResponsiveTableProps<T>) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("md"));

  if (isMobile) {
    return (
      <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
        {rows.map((row, idx) => {
          const key = getRowKey ? getRowKey(row, idx) : idx;

          if (renderMobileCard) {
            return (
              <React.Fragment key={key}>
                {renderMobileCard(row, idx)}
              </React.Fragment>
            );
          }

          return (
            <Card key={key} variant="outlined" sx={{ overflow: "visible" }}>
              <CardContent sx={{ "&:last-child": { pb: 2 } }}>
                {columns.map((col) => (
                  <Box
                    key={col.key}
                    sx={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                      py: 0.5,
                      "&:not(:last-child)": {
                        borderBottom: "1px solid",
                        borderColor: "divider",
                      },
                    }}
                  >
                    <Typography
                      variant="caption"
                      sx={{ color: "text.secondary", fontWeight: 500, mr: 2 }}
                    >
                      {col.label}
                    </Typography>
                    <Typography
                      variant="body2"
                      sx={{ textAlign: "right", wordBreak: "break-word" }}
                    >
                      {col.render
                        ? col.render(row, idx)
                        : (row[col.key] as React.ReactNode) ?? "\u2014"}
                    </Typography>
                  </Box>
                ))}
              </CardContent>
            </Card>
          );
        })}
      </Box>
    );
  }

  // Desktop: standard table
  return (
    <Table>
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
      <TableHeader>
        <TableRow>
          {columns.map((col) => (
            <TableHead key={col.key}>{col.label}</TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row, idx) => {
          const key = getRowKey ? getRowKey(row, idx) : idx;
          return (
            <TableRow key={key}>
              {columns.map((col) => (
                <TableCell key={col.key}>
                  {col.render
                    ? col.render(row, idx)
                    : (row[col.key] as React.ReactNode) ?? "\u2014"}
                </TableCell>
              ))}
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
