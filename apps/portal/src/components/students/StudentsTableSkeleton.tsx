import Box from "@mui/material/Box";
import { Skeleton } from "@/components/ui/skeleton";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface StudentsTableSkeletonProps {
  isMobile?: boolean;
  count?: number;
}

export function StudentsTableSkeleton({ isMobile, count = 5 }: StudentsTableSkeletonProps) {
  if (isMobile) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 ,  display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1.5 } }}>
        {Array.from({ length: count }).map((_, i) => (
          <Card key={i} sx={{ p: { sm: 2 }, animation: 'pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite' }}>
            <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 ,  gap: { sm: 1.5 } }}>
              <Skeleton sx={{ height: { sm: 20 }, width: { sm: 20 }, borderRadius: 1 }} />
              <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 1 ,  display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1.5 } }}>
                <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75, flex: 1 ,  display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1 } }}>
                    <Skeleton sx={{ height: { sm: 20 }, width: '75%' }} />
                    <Skeleton sx={{ height: { sm: 16 }, width: '50%' }} />
                  </Box>
                  <Skeleton sx={{ height: { sm: 24 }, width: { sm: 64 }, borderRadius: '50%' }} />
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 ,  display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1 } }}>
                  <Skeleton sx={{ height: { sm: 16 }, width: '100%' }} />
                  <Skeleton sx={{ height: { sm: 16 }, width: '100%' }} />
                  <Skeleton sx={{ height: { sm: 16 }, width: '66%' }} />
                </Box>
                <Box sx={{ display: 'flex', gap: 0.75 ,  gap: { sm: 1 } }}>
                  <Skeleton sx={{ height: { sm: 40 }, flex: 1 }} />
                  <Skeleton sx={{ height: { sm: 40 }, flex: 1 }} />
                  <Skeleton sx={{ height: { sm: 40 }, width: { sm: 40 } }} />
                </Box>
              </Box>
            </Box>
          </Card>
        ))}
      </Box>
    );
  }

  return (
    <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2 }}>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead><Skeleton sx={{ height: 16, width: 96 }} /></TableHead>
            <TableHead><Skeleton sx={{ height: 16, width: 128 }} /></TableHead>
            <TableHead><Skeleton sx={{ height: 16, width: 160 }} /></TableHead>
            <TableHead><Skeleton sx={{ height: 16, width: 128 }} /></TableHead>
            <TableHead><Skeleton sx={{ height: 16, width: 96 }} /></TableHead>
            <TableHead><Skeleton sx={{ height: 16, width: 80 }} /></TableHead>
            <TableHead sx={{ textAlign: 'right' }}><Skeleton sx={{ height: 16, width: 80, ml: 'auto' }} /></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {Array.from({ length: count }).map((_, i) => (
            <TableRow key={i}>
              <TableCell><Skeleton sx={{ height: 16, width: 96 }} /></TableCell>
              <TableCell><Skeleton sx={{ height: 16, width: 128 }} /></TableCell>
              <TableCell><Skeleton sx={{ height: 16, width: 160 }} /></TableCell>
              <TableCell><Skeleton sx={{ height: 16, width: 112 }} /></TableCell>
              <TableCell><Skeleton sx={{ height: 16, width: 80 }} /></TableCell>
              <TableCell><Skeleton sx={{ height: 24, width: 64, borderRadius: '50%' }} /></TableCell>
              <TableCell>
                <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 0.5 ,  gap: { sm: 1 } }}>
                  <Skeleton sx={{ height: { sm: 32 }, width: { sm: 32 } }} />
                  <Skeleton sx={{ height: { sm: 32 }, width: { sm: 32 } }} />
                  <Skeleton sx={{ height: { sm: 32 }, width: { sm: 32 } }} />
                </Box>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Box>
  );
}
