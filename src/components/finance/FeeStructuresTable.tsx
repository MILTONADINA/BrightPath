import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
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
import { Edit, Trash2 } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

interface FeeStructuresTableProps {
  searchQuery: string;
}

export function FeeStructuresTable({ searchQuery }: FeeStructuresTableProps) {
  const { data: structures, isLoading } = useQuery({
    queryKey: ["fee-structures", searchQuery],
    queryFn: async () => {
      let query = (supabase as Record<string, unknown>)
        .from("fee_structures")
        .select(`
          id,
          name,
          amount,
          frequency,
          is_active,
          academic_year_id
        `)
        .order("name");

      if (searchQuery && searchQuery.trim()) {
        // Sanitize search query to prevent SQL injection
        const { sanitizeSearchQuery } = await import("@/lib/input-sanitization");
        const sanitizedQuery = sanitizeSearchQuery(searchQuery.trim());
        query = query.ilike("name", `%${sanitizedQuery}%`);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[...Array(5)].map((_, i) => (
          <Skeleton key={i} className="h-16 w-full" />
        ))}
      </div>
    );
  }

  if (!structures || structures.length === 0) {
    return (
      <div className="text-center py-12 border rounded-lg">
        <p className="text-muted-foreground">No fee structures found</p>
      </div>
    );
  }

  return (
    <div className="border rounded-lg overflow-hidden">
      <div className="overflow-x-auto">
        <Table role="table" aria-label="Fee structures list">
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Amount</TableHead>
            <TableHead>Frequency</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {structures.map((structure: unknown) => (
            <TableRow key={structure.id}>
              <TableCell className="font-medium">{structure.name}</TableCell>
              <TableCell>${Number(structure.amount).toLocaleString()}</TableCell>
              <TableCell className="capitalize">{structure.frequency}</TableCell>
              <TableCell>
                <Badge variant={structure.is_active ? "default" : "secondary"}>
                  {structure.is_active ? "Active" : "Inactive"}
                </Badge>
              </TableCell>
              <TableCell className="text-right">
                <div className="flex justify-end gap-2">
                  <Button size="sm" variant="ghost" aria-label={`Edit ${structure.name}`}>
                    <Edit className="h-4 w-4" aria-hidden="true" />
                  </Button>
                  <Button size="sm" variant="ghost" aria-label={`Delete ${structure.name}`}>
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      </div>
    </div>
  );
}
