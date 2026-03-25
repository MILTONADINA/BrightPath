import { useFeeStructures, FeeStructure } from "@/hooks/useFees";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Box } from "@mui/material";

interface FeeStructuresTableProps {
  searchQuery: string;
}

export function FeeStructuresTable({ searchQuery }: FeeStructuresTableProps) {
  const { feeStructures: allFeeStructures, isLoading } = useFeeStructures();

  // Client-side filtering
  const structures = allFeeStructures.filter((structure) => {
    if (!searchQuery) return true;
    const searchLower = searchQuery.toLowerCase();
    return structure.name.toLowerCase().includes(searchLower);
  });

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        {[...Array(5)].map((_, i) => (
          <Skeleton key={i} sx={{ height: 64, width: '100%' }} />
        ))}
      </Box>
    );
  }

  if (!structures || structures.length === 0) {
    return (
      <Box sx={{ textAlign: 'center', py: 6, border: 1, borderColor: 'divider', borderRadius: 2 }}>
        <Box component="p" sx={{ color: 'text.secondary' }}>No fee structures found</Box>
      </Box>
    );
  }

  return (
    <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2, overflow: 'hidden' }}>
      <Box sx={{ overflowX: 'auto' }}>
        <Table role="table" aria-label="Fee structures list">
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Amount</TableHead>
              <TableHead>Frequency</TableHead>
              <TableHead>Status</TableHead>
              <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {structures.map((structure: unknown) => (
              <TableRow key={structure.id}>
                <TableCell sx={{ fontWeight: 500 }}>{structure.name}</TableCell>
                <TableCell>${Number(structure.amount).toLocaleString()}</TableCell>
                <TableCell sx={{ textTransform: 'capitalize' }}>{structure.frequency}</TableCell>
                <TableCell>
                  <Badge variant={structure.is_active ? "default" : "secondary"}>
                    {structure.is_active ? "Active" : "Inactive"}
                  </Badge>
                </TableCell>
                <TableCell sx={{ textAlign: 'right' }}>
                  <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                    <Button size="sm" variant="ghost" aria-label={`Edit ${structure.name}`}>
                      <EditIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
                    </Button>
                    <Button size="sm" variant="ghost" aria-label={`Delete ${structure.name}`}>
                      <DeleteIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
                    </Button>
                  </Box>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Box>
    </Box>
  );
}
