/**
 * Users & Roles Management
 * Admin page to invite users and assign roles
 */

import { useState } from "react";
import MailIcon from "@mui/icons-material/Mail";
import PersonAddIcon from "@mui/icons-material/PersonAdd";
import SearchIcon from "@mui/icons-material/Search";
import UploadIcon from "@mui/icons-material/Upload";
import { SendInvitationDialog } from "@/components/admin/SendInvitationDialog";
import { EditUserRoleDialog } from "@/components/admin/EditUserRoleDialog";
import { BulkUserImportDialog } from "@/components/admin/BulkUserImportDialog";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/shared/PageHeader";
import { useTenantUsers } from "@/hooks/useAdmin";
import { useAuth } from "@/contexts/AuthContext";
import Box from "@mui/material/Box";

export default function UsersRoles() {
  const { profile } = useAuth();
  const [searchTerm, setSearchTerm] = useState("");
  const [inviteDialogOpen, setInviteDialogOpen] = useState(false);
  const [bulkImportOpen, setBulkImportOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  // State for user editing
  const [selectedUser, setSelectedUser] = useState<{
    id: string;
    email: string;
    full_name: string; // Dialog expects string, not null (handle null in map)
    phone?: string;
    user_roles: Array<{ role: string }>;
  } | null>(null);

  // Fetch users in the tenant using the refactored hook
  const { data: users, isLoading } = useTenantUsers(profile?.tenant_id);

  const filteredUsers = users?.filter(user =>
    user.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    user.email?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Users & Roles"
        description="Invite users and manage role assignments"
      />

      {/* Invite User Card */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <PersonAddIcon sx={{ height: 20, width: 20 }} />
            Add Users
          </CardTitle>
          <CardDescription>
            Invite individual users or import multiple users at once
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Box sx={{ display: 'flex', gap: 1.5 }}>
            <Button onClick={() => setInviteDialogOpen(true)} sx={{ flex: 1 }}>
              <MailIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Invite Single User
            </Button>
            <Button onClick={() => setBulkImportOpen(true)} variant="outline" sx={{ flex: 1 }}>
              <UploadIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Bulk Import Users
            </Button>
          </Box>
        </CardContent>
      </Card>

      {/* Existing Users */}
      <Card>
        <CardHeader>
          <CardTitle>Existing Users</CardTitle>
          <CardDescription>
            Manage user roles and access permissions
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Box sx={{ mb: 2 }}>
            <Box sx={{ position: 'relative' }}>
              <SearchIcon sx={{ position: 'absolute', left: 8, top: '50%', transform: 'translateY(-50%)', height: 16, width: 16, color: 'text.secondary' }} />
              <Input
                placeholder="Search users..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                sx={{ pl: 4 }}
              />
            </Box>
          </Box>

          <Box sx={{ borderRadius: '6px', border: 1, borderColor: 'divider' }}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Roles</TableHead>
                  <TableHead>Added</TableHead>
                  <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={6} sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                      Loading users...
                    </TableCell>
                  </TableRow>
                ) : filteredUsers && filteredUsers.length > 0 ? (
                  filteredUsers.map((user) => (
                    <TableRow key={user.id}>
                      <TableCell sx={{ fontWeight: 500 }}>{user.full_name || 'N/A'}</TableCell>
                      <TableCell>{user.email || 'N/A'}</TableCell>
                      <TableCell>{user.phone || 'N/A'}</TableCell>
                      <TableCell>
                        <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
                          {user.roles?.map((ur, idx: number) => (
                            <Badge key={idx} variant="outline">
                              {ur.role.replaceAll('_', ' ')}
                            </Badge>
                          ))}
                        </Box>
                      </TableCell>
                      <TableCell>
                        {user.created_at ? new Date(user.created_at).toLocaleDateString() : 'N/A'}
                      </TableCell>
                      <TableCell sx={{ textAlign: 'right' }}>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setSelectedUser({
                                id: user.id,
                                email: user.email || '',
                                full_name: user.full_name || '',
                                phone: user.phone,
                                user_roles: user.roles || []
                            });
                            setEditDialogOpen(true);
                          }}
                        >
                          Edit
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={6} sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                      No users found
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </Box>
        </CardContent>
      </Card>

      <SendInvitationDialog open={inviteDialogOpen} onOpenChange={setInviteDialogOpen} />
      <BulkUserImportDialog open={bulkImportOpen} onOpenChange={setBulkImportOpen} />
      <EditUserRoleDialog
        open={editDialogOpen}
        onOpenChange={setEditDialogOpen}
        user={selectedUser}
      />
    </Box>
  );
}

