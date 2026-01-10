import { useQuery } from "@tanstack/react-query";
import EditIcon from "@mui/icons-material/Edit";
import SecurityIcon from "@mui/icons-material/Security";
import VisibilityIcon from "@mui/icons-material/Visibility";
import { supabase } from "@/integrations/supabase/client";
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
import { useNavigate } from "react-router-dom";
import { Skeleton } from "@/components/ui/skeleton";
import { useState } from "react";
import { ManageRolesDialog } from "./ManageRolesDialog";
import { useAuth } from "@/contexts/AuthContext";
import { useIsMobile } from "@/hooks/useMobile";
import { useStaff } from "@/hooks/queries/useStaff";
import { StaffCard } from "./StaffCard";

interface StaffTableProps {
  searchQuery: string;
  roleFilter: string;
}

export function StaffTable({ searchQuery, roleFilter }: StaffTableProps) {
  const navigate = useNavigate();
  const [selectedStaffId, setSelectedStaffId] = useState<string | null>(null);
  const [isRolesDialogOpen, setIsRolesDialogOpen] = useState(false);
  const { profile } = useAuth();
  const isMobile = useIsMobile();

  const { data: staff, isLoading } = useStaff();

  // Transform staff data for the table
  const staffList = (staff || []).map(member => ({
    id: member.id,
    full_name: member.users?.profiles?.full_name || "Unknown",
    username: member.staff_number || "—",
    email: member.users?.email || "No Email",
    phone: member.users?.profiles?.phone || "—",
    roles: [member.designation || 'staff'], // Using designation as role proxy or fetch roles separately
    temp_password: null, 
    isPending: member.employment_status === 'on_leave', // Example logic or false
    created_at: member.created_at
  }));

  // Helper for filtering
  const filteredStaff = staffList.filter(member => {
    // Role filter
    if (roleFilter !== 'all' && !member.roles.includes(roleFilter)) return false;

    // Search filter
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      return (
        member.full_name.toLowerCase().includes(q) ||
        member.email.toLowerCase().includes(q) ||
        (member.phone || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  // Use filtered list
  const displayStaff = filteredStaff;

  const handleManageRoles = (staffId: string) => {
    setSelectedStaffId(staffId);
    setIsRolesDialogOpen(true);
  };

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[...Array(5)].map((_, i) => (
          <Skeleton key={`skeleton-${i}`} className="h-16 w-full" />
        ))}
      </div>
    );
  }

  if (!staff || staff.length === 0) {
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
          {staff.map((member) => (
            <StaffCard
              key={member.id}
              member={member}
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
                <TableHead scope="col">Username</TableHead>
                <TableHead scope="col">Email</TableHead>
                <TableHead scope="col">Phone</TableHead>
                <TableHead scope="col">Roles</TableHead>
                <TableHead scope="col">Password</TableHead>
                <TableHead scope="col" className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {staff.map((member) => (
                <TableRow key={member.id}>
                  <TableCell className="font-medium">
                    <div className="flex items-center gap-2">
                      <span>{member.full_name}</span>
                      {member.isPending && (
                        <Badge variant="outline" className="bg-yellow-50 text-yellow-700 border-yellow-200">
                          Pending Invite
                        </Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-sm">
                    {member.username || "—"}
                  </TableCell>
                  <TableCell>{member.email}</TableCell>
                  <TableCell>{member.phone || "—"}</TableCell>
                  <TableCell>
                    <div className="flex gap-1 flex-wrap">
                      {(member.roles as string[]).map((role: string) => (
                        <Badge key={role} variant="secondary">
                          {role.replace("_", " ")}
                        </Badge>
                      ))}
                    </div>
                  </TableCell>
                  <TableCell>
                    {member.isPending && member.temp_password ? (
                      <div className="flex items-center gap-2">
                        <code className="text-xs bg-muted px-2 py-1 rounded">
                          {member.temp_password}
                        </code>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-6 w-6 p-0"
                          onClick={() => {
                            navigator.clipboard.writeText(member.temp_password as string);
                          }}
                        >
                          <span className="sr-only">Copy password</span>
                          📋
                        </Button>
                      </div>
                    ) : (
                      <span className="text-muted-foreground text-sm">—</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleManageRoles(member.id)}
                        disabled={member.isPending}
                        className={member.isPending ? "opacity-50 pointer-events-none" : ""}
                        aria-label={`Manage roles for ${member.full_name}`}
                      >
                        <SecurityIcon className="h-4 w-4" aria-hidden="true" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => navigate(`/staff/${member.id}`)}
                        disabled={member.isPending}
                        className={member.isPending ? "opacity-50 pointer-events-none" : ""}
                        aria-label={`View ${member.full_name}`}
                      >
                        <VisibilityIcon className="h-4 w-4" aria-hidden="true" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => navigate(`/staff/${member.id}/edit`)}
                        disabled={member.isPending}
                        className={member.isPending ? "opacity-50 pointer-events-none" : ""}
                        aria-label={`Edit ${member.full_name}`}
                      >
                        <EditIcon className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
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
