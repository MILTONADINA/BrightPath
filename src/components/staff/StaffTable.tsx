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

interface StaffTableProps {
  searchQuery: string;
  roleFilter: string;
}

export function StaffTable({ searchQuery, roleFilter }: StaffTableProps) {
  const navigate = useNavigate();
  const [selectedStaffId, setSelectedStaffId] = useState<string | null>(null);
  const [isRolesDialogOpen, setIsRolesDialogOpen] = useState(false);

  const { data: staff, isLoading } = useQuery({
    queryKey: ["staff", searchQuery, roleFilter],
    queryFn: async () => {
      let query = supabase
        .from("profiles")
        .select(`
          id,
          full_name,
          email,
          phone,
          user_roles!inner(
            role,
            school_id
          )
        `)
        .not("user_roles", "is", null);

      if (roleFilter !== "all") {
        query = query.eq("user_roles.role", roleFilter as any);
      }

      if (searchQuery) {
        query = query.or(
          `full_name.ilike.%${searchQuery}%,email.ilike.%${searchQuery}%`
        );
      }

      const { data, error } = await query;
      if (error) throw error;

      // Group roles by profile
      const staffMap = new Map();
      data?.forEach((item: any) => {
        if (!staffMap.has(item.id)) {
          staffMap.set(item.id, {
            id: item.id,
            full_name: item.full_name,
            email: item.email,
            phone: item.phone,
            roles: [],
          });
        }
        const staff = staffMap.get(item.id);
        if (item.user_roles && !staff.roles.includes(item.user_roles.role)) {
          staff.roles.push(item.user_roles.role);
        }
      });

      return Array.from(staffMap.values());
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

  return (
    <>
      <div className="border rounded-lg">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead>Roles</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {staff.map((member: any) => (
              <TableRow key={member.id}>
                <TableCell className="font-medium">{member.full_name}</TableCell>
                <TableCell>{member.email}</TableCell>
                <TableCell>{member.phone || "—"}</TableCell>
                <TableCell>
                  <div className="flex gap-1 flex-wrap">
                    {member.roles.map((role: string) => (
                      <Badge key={role} variant="secondary">
                        {role.replace("_", " ")}
                      </Badge>
                    ))}
                  </div>
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-2">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleManageRoles(member.id)}
                    >
                      <Shield className="h-4 w-4" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => navigate(`/staff/${member.id}`)}
                    >
                      <Eye className="h-4 w-4" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => navigate(`/staff/${member.id}/edit`)}
                    >
                      <Edit className="h-4 w-4" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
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
