/**
 * Skeleton loader for data tables
 * Prevents layout shift during data loading
 */

import { Skeleton } from "@/components/ui/skeleton";
import {
import { Box } from "@mui/material";
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface TableSkeletonProps {
  columns?: number;
  rows?: number;
}

export function TableSkeleton({ columns = 5, rows = 10 }: TableSkeletonProps) {
  return (
    <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2, overflowX: 'auto' }}>
      <Table>
        <TableHeader>
          <TableRow>
            {Array.from({ length: columns }).map((_, i) => (
              <TableHead key={i} sx={{ py: { sm: 1.5 } }}>
                <Skeleton sx={{ height: { sm: 16 }, width: { sm: 96 } }} />
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {Array.from({ length: rows }).map((_, rowIndex) => (
            <TableRow key={rowIndex}>
              {Array.from({ length: columns }).map((_, colIndex) => (
                <TableCell key={colIndex} sx={{ py: { sm: 1.5 } }}>
                  <Skeleton sx={{ height: { sm: 16 }, width: '100%' }} />
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Box>
  );
}
