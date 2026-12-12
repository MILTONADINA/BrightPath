/**
 * Users & Roles Management
 * Admin page to invite users and assign roles
 */

import { useState } from 'react';
import PersonAddIcon from '@mui/icons-material/PersonAdd';
import SearchIcon from '@mui/icons-material/Search';
import { AddStaffDialog } from '@/components/staff/AddStaffDialog';
import { EditUserRoleDialog } from '@/components/admin/EditUserRoleDialog';
import {
  RecoveryLinkDialog,
  type RecoveryLinkTarget,
} from '@/components/identity/RecoveryLinkDialog';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { PageHeader } from '@/components/shared/PageHeader';
import { ErrorState } from '@/components/shared/ErrorState';
import { useTenantUsers } from '@/hooks/useAdmin';
import { useAuth } from '@/contexts/AuthContext';
import Box from '@mui/material/Box';

export default function UsersRoles() {
  const { profile, hasRole } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');
  const [addStaffDialogOpen, setAddStaffDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  // INV-SEC-220: the reset-link dialog holds its one-time link in its own state.
  const [resetTarget, setResetTarget] = useState<RecoveryLinkTarget | null>(
    null,
  );
  const online = useOnlineStatus();
  // State for user editing
  const [selectedUser, setSelectedUser] = useState<{
    id: string;
    organization_id?: string | null;
    email: string;
    full_name: string; // Dialog expects string, not null (handle null in map)
    phone?: string;
    user_roles: Array<{ role: string }>;
  } | null>(null);

  // Fetch users in the tenant using the refactored hook
  const {
    data: users,
    isLoading,
    isError,
    error,
    refetch,
  } = useTenantUsers(profile?.tenant_id ?? undefined, searchTerm.trim());
  const canCreateStaff = hasRole('admin') || hasRole('school_admin');

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Users & Roles"
        description="Add staff and manage role assignments"
      />

      {canCreateStaff && (
        <Card>
          <CardHeader>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <PersonAddIcon sx={{ height: 20, width: 20 }} />
              Add Staff
            </CardTitle>
            <CardDescription>
              Create the staff record, tenant role, and secure account
              invitation in one workflow
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Box sx={{ display: 'flex' }}>
              <Button onClick={() => setAddStaffDialogOpen(true)}>
                <PersonAddIcon sx={{ mr: 1, height: 16, width: 16 }} />
                Add Staff
              </Button>
            </Box>
          </CardContent>
        </Card>
      )}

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
              <SearchIcon
                sx={{
                  position: 'absolute',
                  left: 8,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  height: 16,
                  width: 16,
                  color: 'text.secondary',
                }}
              />
              <Input
                placeholder="Search users..."
                // FR-011: a search box is never an autofill target on a role screen.
                autoComplete="off"
                aria-label="Search users"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                sx={{ pl: 4 }}
              />
            </Box>
          </Box>

          {isError ? (
            <ErrorState
              error={error}
              title="Unable to load users"
              message="The tenant user directory is unavailable. No empty-directory assumption was made."
              retry={() => void refetch()}
            />
          ) : (
            <Box
              sx={{ borderRadius: '6px', border: 1, borderColor: 'divider' }}
            >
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
                      <TableCell
                        colSpan={6}
                        sx={{
                          textAlign: 'center',
                          py: 4,
                          color: 'text.secondary',
                        }}
                      >
                        Loading users...
                      </TableCell>
                    </TableRow>
                  ) : users && users.length > 0 ? (
                    users.map((user) => (
                      <TableRow key={user.id}>
                        <TableCell sx={{ fontWeight: 500 }}>
                          {user.full_name || 'N/A'}
                        </TableCell>
                        <TableCell>{user.email || 'N/A'}</TableCell>
                        <TableCell>{user.phone || 'N/A'}</TableCell>
                        <TableCell>
                          <Box
                            sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}
                          >
                            {user.roles?.map((ur, idx: number) => (
                              <Badge key={idx} variant="outline">
                                {ur.role.replace(/_/g, ' ')}
                              </Badge>
                            ))}
                          </Box>
                        </TableCell>
                        <TableCell>
                          {user.created_at
                            ? new Date(user.created_at).toLocaleDateString()
                            : 'N/A'}
                        </TableCell>
                        <TableCell sx={{ textAlign: 'right' }}>
                          {canCreateStaff && user.id !== profile?.id && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() =>
                                setResetTarget({
                                  id: user.id,
                                  name:
                                    user.full_name || user.email || 'this person',
                                })
                              }
                            >
                              Create reset link
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setSelectedUser({
                                id: user.id,
                                organization_id: user.organization_id,
                                email: user.email || '',
                                full_name: user.full_name || '',
                                phone: user.phone,
                                user_roles: user.roles || [],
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
                      <TableCell
                        colSpan={6}
                        sx={{
                          textAlign: 'center',
                          py: 4,
                          color: 'text.secondary',
                        }}
                      >
                        {searchTerm.trim()
                          ? 'No users match your search'
                          : 'No users found'}
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </Box>
          )}
        </CardContent>
      </Card>

      {canCreateStaff && (
        <AddStaffDialog
          open={addStaffDialogOpen}
          onOpenChange={setAddStaffDialogOpen}
        />
      )}
      {canCreateStaff && (
        <RecoveryLinkDialog
          open={resetTarget !== null}
          target={resetTarget}
          online={online}
          onClose={() => setResetTarget(null)}
        />
      )}
      <EditUserRoleDialog
        open={editDialogOpen}
        onOpenChange={setEditDialogOpen}
        user={selectedUser}
      />
    </Box>
  );
}
