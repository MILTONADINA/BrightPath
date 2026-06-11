
import EditIcon from "@mui/icons-material/Edit";
import SecurityIcon from "@mui/icons-material/Security";
import VisibilityIcon from "@mui/icons-material/Visibility";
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
import { Box } from "@mui/material";

interface StaffTableProps {
  searchQuery: string;
  roleFilter: string;
}

export function StaffTable({ searchQuery, roleFilter }: StaffTableProps) {
  const navigate = useNavigate();
  const [selectedStaffId, setSelectedStaffId] = useState<string | null>(null);
  const [isRolesDialogOpen, setIsRolesDialogOpen] = useState(false);
  useAuth();
  const isMobile = useIsMobile();

  const { data: staff, isLoading, error } = useStaff();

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
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        {[...Array(5)].map((_, i) => (
          <Skeleton key={`skeleton-${i}`} sx={{ height: 64, width: '100%' }} />
        ))}
      </Box>
    );
  }

  if (error) {
    return (
      <Box sx={{ textAlign: 'center', py: 6, border: 1, borderColor: 'error.light', borderRadius: 2 }}>
        <Box component="p" sx={{ color: 'error.main', fontWeight: 500 }}>Failed to load staff</Box>
        <Box component="p" sx={{ color: 'text.secondary', fontSize: '0.875rem', mt: 0.5 }}>
          {error instanceof Error ? error.message : 'Please try again or contact support.'}
        </Box>
      </Box>
    );
  }

  if (displayStaff.length === 0) {
    return (
      <Box sx={{ textAlign: 'center', py: 6, border: 1, borderColor: 'divider', borderRadius: 2 }}>
        <Box component="p" sx={{ color: 'text.secondary' }}>No staff members found</Box>
      </Box>
    );
  }

  // Mobile card view
  if (isMobile) {
    return (
      <>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          {displayStaff.map((member) => {
            const original = (staff || []).find((s) => s.id === member.id);
            if (!original) return null;
            return (
              <StaffCard
                key={member.id}
                member={original}
                onManageRoles={handleManageRoles}
              />
            );
          })}
        </Box>
      </>
    );
  }

  // Desktop table view
  return (
    <>
      <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2, overflow: 'hidden' }}>
        <Box sx={{ overflowX: 'auto' }}>
          <Table role="table" aria-label="Staff list">
            <TableHeader>
              <TableRow>
                <TableHead scope="col">Name</TableHead>
                <TableHead scope="col">Username</TableHead>
                <TableHead scope="col">Email</TableHead>
                <TableHead scope="col">Phone</TableHead>
                <TableHead scope="col">Roles</TableHead>
                <TableHead scope="col">Password</TableHead>
                <TableHead scope="col" sx={{ textAlign: 'right' }}>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {displayStaff.map((member) => (
                <TableRow key={member.id}>
                  <TableCell sx={{ fontWeight: 500 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <span>{member.full_name}</span>
                      {member.isPending && (
                        <Badge variant="outline" sx={{ bgcolor: 'warning.light', color: 'warning.main', borderColor: 'warning.light' }}>
                          Pending Invite
                        </Badge>
                      )}
                    </Box>
                  </TableCell>
                  <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>
                    {member.username || "—"}
                  </TableCell>
                  <TableCell>{member.email}</TableCell>
                  <TableCell>{member.phone || "—"}</TableCell>
                  <TableCell>
                    <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
                      {(member.roles as string[]).map((role: string) => (
                        <Badge key={role} variant="secondary">
                          {role.replace("_", " ")}
                        </Badge>
                      ))}
                    </Box>
                  </TableCell>
                  <TableCell>
                    {member.isPending && member.temp_password ? (
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <code sx={{ fontSize: '0.75rem', bgcolor: 'grey.100', px: 1, py: 0.5, borderRadius: 1 }}>
                          {member.temp_password}
                        </code>
                        <Button
                          size="sm"
                          variant="ghost"
                          sx={{ height: 24, width: 24, p: 0 }}
                          onClick={() => {
                            navigator.clipboard.writeText(member.temp_password as string);
                          }}
                        >
                          <Box component="span" sx={{ position: 'absolute', width: '1px', height: '1px', p: 0, m: '-1px', overflow: 'hidden', clip: 'rect(0,0,0,0)', whiteSpace: 'nowrap', borderWidth: 0 }}>Copy password</Box>
                          📋
                        </Button>
                      </Box>
                    ) : (
                      <Box component="span" sx={{ color: 'text.secondary', fontSize: '0.875rem' }}>—</Box>
                    )}
                  </TableCell>
                  <TableCell sx={{ textAlign: 'right' }}>
                    <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleManageRoles(member.id)}
                        disabled={member.isPending}
                        sx={member.isPending ? { opacity: 0.5, pointerEvents: 'none' } : {}}
                        aria-label={`Manage roles for ${member.full_name}`}
                      >
                        <SecurityIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => navigate(`/staff/${member.id}`)}
                        disabled={member.isPending}
                        sx={member.isPending ? { opacity: 0.5, pointerEvents: 'none' } : {}}
                        aria-label={`View ${member.full_name}`}
                      >
                        <VisibilityIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => navigate(`/staff/${member.id}/edit`)}
                        disabled={member.isPending}
                        sx={member.isPending ? { opacity: 0.5, pointerEvents: 'none' } : {}}
                        aria-label={`Edit ${member.full_name}`}
                      >
                        <EditIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
                      </Button>
                    </Box>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>
      </Box>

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
