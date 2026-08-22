import AddIcon from "@mui/icons-material/Add";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Term } from "@/types/database";
import { Box } from "@mui/material";
import { formatDbDate } from "@/lib/db-calendar-date";

interface TermsTableProps {
  terms: Term[] | undefined;
  academicYears: unknown[] | undefined;
  onEdit: (term: Term) => void;
  onDelete: (id: string) => void;
  onCreate: () => void;
}

export function TermsTable({ terms, academicYears, onEdit, onDelete, onCreate }: TermsTableProps) {
  if (!academicYears || academicYears.length === 0) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', py: { sm: 6 }, textAlign: 'center', px: 2 }}>
        <CalendarTodayIcon sx={{ height: { sm: 48 }, width: { sm: 48 }, color: 'text.secondary', mb: { sm: 2 } }} />
        <Box component="h3" sx={{ fontSize: { sm: '1.125rem' }, fontWeight: 600, mb: { sm: 1 } }}>No Academic Years</Box>
        <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary', mb: { sm: 2 } }}>
          Please create an academic year first before adding terms
        </Box>
      </Box>
    );
  }

  if (!terms || terms.length === 0) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', py: { sm: 6 }, textAlign: 'center', px: 2 }}>
        <CalendarTodayIcon sx={{ height: { sm: 48 }, width: { sm: 48 }, color: 'text.secondary', mb: { sm: 2 } }} />
        <Box component="h3" sx={{ fontSize: { sm: '1.125rem' }, fontWeight: 600, mb: { sm: 1 } }}>No Terms</Box>
        <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary', mb: { sm: 2 } }}>
          Get started by creating your first term
        </Box>
        <Button onClick={onCreate} sx={{ height: { md: 36 } }}>
          <AddIcon sx={{ mr: 1, height: { sm: 16 }, width: { sm: 16 } }} />
          Add Term
        </Button>
      </Box>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Term</TableHead>
          <TableHead>Name</TableHead>
          <TableHead>Start Date</TableHead>
          <TableHead>End Date</TableHead>
          <TableHead>Status</TableHead>
          <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {terms.map((term) => (
          <TableRow key={term.id}>
            <TableCell sx={{ fontWeight: 500 }}>Term {term.number}</TableCell>
            <TableCell>{term.name}</TableCell>
            <TableCell>{formatDbDate(term.start_date, "MMM d, yyyy")}</TableCell>
            <TableCell>{formatDbDate(term.end_date, "MMM d, yyyy")}</TableCell>
            <TableCell>
              {term.is_current ? (
                <Badge variant="default">Current</Badge>
              ) : (
                <Badge variant="secondary">Inactive</Badge>
              )}
            </TableCell>
            <TableCell sx={{ textAlign: 'right' }}>
              <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: { sm: 0.5 } }}>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => onEdit(term)}
                  aria-label={`Edit ${term.name}`}
                  sx={{ height: { md: 36 }, width: { md: 36 } }}
                >
                  <EditIcon sx={{ height: { sm: 16 }, width: { sm: 16 } }} />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => onDelete(term.id)}
                  aria-label={`Delete ${term.name}`}
                  sx={{ height: { md: 36 }, width: { md: 36 } }}
                >
                  <DeleteIcon sx={{ height: { sm: 16 }, width: { sm: 16 } }} />
                </Button>
              </Box>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
