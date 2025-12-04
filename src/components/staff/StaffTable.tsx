import { useQuery } from "@tanstack/react-query";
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
import { Eye, Edit, Shield } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Skeleton } from "@/components/ui/skeleton";
import { useState } from "react";
import { ManageRolesDialog } from "./ManageRolesDialog";
import { useAuth } from "@/contexts/AuthContext";
import { useIsMobile } from "@/hooks/use-mobile";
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

  const { data: staff, isLoading } = useQuery({
    queryKey: ["staff", searchQuery, roleFilter],
    queryFn: async () => {
      // Build existing staff list based on roles table
      type RoleRow = { user_id: string; role: string; school_id: string };
      type ProfileRow = { id: string; full_name: string; email: string; phone: string };

      type StaffMemberWithRoles = {
        id: string;
        full_name: string;
        email: string;
        phone: string;
        roles: string[];
      };
      let staffList: StaffMemberWithRoles[] = [];
      if (profile?.school_id) {
        const { data: rolesData, error: rolesError } = await supabase
          .from('user_roles')
          .select('user_id, role, school_id')
          .eq('school_id', profile.school_id);
        if (!rolesError && rolesData && rolesData.length > 0) {
          const byUser: Record<string, string[]> = {};
          (rolesData as RoleRow[]).forEach((r) => {
            byUser[r.user_id] = byUser[r.user_id] || [];
            if (!byUser[r.user_id].includes(r.role)) byUser[r.user_id].push(r.role);
          });
          const userIds = Object.keys(byUser);
          if (userIds.length > 0) {
            const { data: profs, error: profErr } = await supabase
              .from('profiles')
              .select('id, full_name, email, phone')
              .in('id', userIds as string[]);
            if (!profErr && profs) {
              staffList = (profs as ProfileRow[]).map((p) => ({
                id: p.id,
                full_name: p.full_name,
                email: p.email,
                phone: p.phone,
                roles: byUser[p.id] || [],
              }));
            }
          }
        }
      }

      // Apply client-side filters to existing staff
      if (roleFilter !== 'all') {
        staffList = staffList.filter((s) => s.roles.includes(roleFilter));
      }
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        staffList = staffList.filter(
          (s) =>
            (s.full_name || '').toLowerCase().includes(q) ||
            (s.email || '').toLowerCase().includes(q)
        );
      }

      // Pending invitations for staff roles (using correct role IDs)
      type AppRole = "admin" | "exam_officer" | "finance" | "hod" | "owner" | "parent" | "platform_admin" | "principal" | "school_admin" | "student" | "teacher" | "vendor";
      const staffRoles: readonly AppRole[] = ['admin','principal','teacher','finance','exam_officer','hod'];
      const { data: invitesData, error: invitesError } = await supabase
        .from('user_invitations_v2')
        .select('id, username, display_name, email, phone, role, status, temp_password, created_at')
        .eq('status','pending')
        .in('role', staffRoles);
      if (invitesError) {
        // If RLS blocks invites, just return staff
        return staffList;
      }

      type InviteRow = {
        id: string;
        username: string | null;
        display_name: string;
        email: string | null;
        phone: string | null;
        role: string;
        temp_password?: string | null;
        created_at: string;
      };

      let invites = ((invitesData || []) as InviteRow[]).map((inv) => ({
        id: `invite-${inv.id}`,
        full_name: inv.display_name,
        username: inv.username,
        email: inv.email,
        phone: inv.phone,
        roles: [inv.role],
        temp_password: inv.temp_password,
        isPending: true,
        created_at: inv.created_at,
      }));

      // Apply client-side filters to invites
      if (roleFilter !== 'all') {
        invites = invites.filter((i) => (i.roles as string[]).includes(roleFilter));
      }
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        invites = invites.filter((i) =>
          (i.full_name || '').toLowerCase().includes(q) ||
          (i.email || '').toLowerCase().includes(q)
        );
      }

      return [...staffList, ...invites];
    },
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
                      <Shield className="h-4 w-4" aria-hidden="true" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => navigate(`/staff/${member.id}`)}
                      disabled={member.isPending}
                      className={member.isPending ? "opacity-50 pointer-events-none" : ""}
                      aria-label={`View ${member.full_name}`}
                    >
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => navigate(`/staff/${member.id}/edit`)}
                      disabled={member.isPending}
                      className={member.isPending ? "opacity-50 pointer-events-none" : ""}
                      aria-label={`Edit ${member.full_name}`}
                    >
                      <Edit className="h-4 w-4" aria-hidden="true" />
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
