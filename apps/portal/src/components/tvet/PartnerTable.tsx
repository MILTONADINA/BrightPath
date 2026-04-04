import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import type { Partner } from "@/lib/api/tvet";

interface PartnerTableProps {
  partners: Partner[];
  onEdit: (partner: Partner) => void;
  onDelete: (id: string) => void;
}

export function PartnerTable({ partners, onEdit, onDelete }: PartnerTableProps) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Company</TableHead>
          <TableHead>Sector</TableHead>
          <TableHead>Contact</TableHead>
          <TableHead>Slots</TableHead>
          <TableHead>Status</TableHead>
          <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {partners.length === 0 ? (
          <TableRow>
            <TableCell colSpan={6} sx={{ textAlign: 'center', color: 'text.secondary', py: 4 }}>
              No partners found. Add one to get started.
            </TableCell>
          </TableRow>
        ) : (
          partners.map((partner: Partner) => (
            <TableRow key={partner.id}>
              <TableCell sx={{ fontWeight: 500 }}>{partner.company_name}</TableCell>
              <TableCell>{partner.industry_sector || "-"}</TableCell>
              <TableCell>{partner.contact_person || "-"}</TableCell>
              <TableCell>{partner.max_attachment_slots || "-"}</TableCell>
              <TableCell>
                <Badge variant={partner.is_active ? "default" : "secondary"}>
                  {partner.is_active ? "Active" : "Inactive"}
                </Badge>
              </TableCell>
              <TableCell sx={{ textAlign: 'right' }}>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onEdit(partner)}
                  aria-label={`Edit ${partner.company_name}`}
                >
                  <EditIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onDelete(partner.id)}
                  aria-label={`Delete ${partner.company_name}`}
                >
                  <DeleteIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
                </Button>
              </TableCell>
            </TableRow>
          ))
        )}
      </TableBody>
    </Table>
  );
}
