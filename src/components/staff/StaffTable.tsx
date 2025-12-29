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
import { Eye, Edit, Shield } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Skeleton } from "@/components/ui/skeleton";
import { useState } from "react";
import { ManageRolesDialog } from "./ManageRolesDialog";
import { useAuth } from "@/contexts/AuthContext";
import { useIsMobile } from "@/hooks/use-mobile";
import { StaffCard } from "./StaffCard";
import { useStaff } from "@/hooks/useStaff";

interface StaffTableProps {
  searchQuery: string;
  roleFilter: string;
}

export function StaffTable({ searchQuery, roleFilter }: StaffTableProps) {
  const navigate = useNavigate();
  const [selectedStaffId, setSelectedStaffId] = useState<string | null>(null);
  const [isRolesDialogOpen, setIsRolesDialogOpen] = useState(false);
  useAuth(); // Keep for context, profile not directly used
  const isMobile = useIsMobile();

  const { staff, isLoading } = useStaff();

  // Define type for staff members from the hook
  type StaffMember = NonNullable<typeof staff>[number];

  // Filter staff based on search and role
  const filteredStaff = (staff || []).filter((member: StaffMember) => {
    // Role filter
    if (roleFilter !== 'all' && member.role !== roleFilter) return false;

    // Search filter
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const fullName = `${member.first_name || ''} ${member.last_name || ''}`.toLowerCase();
      return (
        fullName.includes(q) ||
        (member.email || '').toLowerCase().includes(q) ||
        (member.phone || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const handleManageRoles = (staffId: string) => {
    setSelectedStaffId(staffId);
    setIsRolesDialogOpen(true);
  };

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[...Array(5)].map((_, i) => (
          <Skeleton key={i} className="h-16 w-full" />
        ))}
      </div>
    );
  }

  if (!filteredStaff || filteredStaff.length === 0) {
    return (
      <div className="text-center py-12 border rounded-lg">
        <p className="text-muted-foreground">No staff members found</p>
      </div>
    );
  }

  // Mobile card view
  if (isMobile) {
    return (
      <>
        <div className="space-y-3">
          {filteredStaff.map((member: StaffMember) => (
            <StaffCard
              key={member.id}
              member={{
                id: member.id,
                full_name: `${member.first_name || ''} ${member.last_name || ''}`,
                email: member.email || null,
                phone: member.phone || null,
                roles: [member.role || 'staff'],
                isPending: false,
              }}
              onManageRoles={handleManageRoles}
            />
          ))}
        </div>
      </>
    );
  }

  // Desktop table view
  return (
    <>
      <div className="border rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <Table role="table" aria-label="Staff list">
            <TableHeader>
              <TableRow>
                <TableHead scope="col">Name</TableHead>
                <TableHead scope="col">Employee #</TableHead>
                <TableHead scope="col">Email</TableHead>
                <TableHead scope="col">Phone</TableHead>
                <TableHead scope="col">Role</TableHead>
                <TableHead scope="col" className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredStaff.map((member: StaffMember) => {
                const fullName = `${member.first_name || ''} ${member.last_name || ''}`;
                return (
                <TableRow key={member.id}>
                  <TableCell className="font-medium">
                    <span>{fullName}</span>
                  </TableCell>
                  <TableCell className="font-mono text-sm">
                    {member.employee_number || "—"}
                  </TableCell>
                  <TableCell>{member.email || "—"}</TableCell>
                  <TableCell>{member.phone || "—"}</TableCell>
                  <TableCell>
                    <Badge variant="secondary">
                      {(member.role || 'staff').replace("_", " ")}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleManageRoles(member.id)}
                        aria-label={`Manage roles for ${fullName}`}
                      >
                        <Shield className="h-4 w-4" aria-hidden="true" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => navigate(`/staff/${member.id}`)}
                        aria-label={`View ${fullName}`}
                      >
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => navigate(`/staff/${member.id}/edit`)}
                        aria-label={`Edit ${fullName}`}
                      >
                        <Edit className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
              })}
            </TableBody>
          </Table>
        </div>
      </div>

      {selectedStaffId && (
        <ManageRolesDialog
          open={isRolesDialogOpen}
          onOpenChange={setIsRolesDialogOpen}
          staffId={selectedStaffId}
        />
      )}
    </>
  );
}
