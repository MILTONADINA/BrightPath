import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import DeleteIcon from "@mui/icons-material/Delete";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { useToast } from "@/hooks/useToast";
import { Box } from "@mui/material";
import { ErrorState } from "@/components/shared/ErrorState";
import {
  useEmailWhitelist,
  useAddEmailWhitelist,
  useDeleteEmailWhitelist,
} from "@/hooks/useEmailWhitelist";

export default function EmailWhitelistManagement() {
  const { toast } = useToast();
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const [formData, setFormData] = useState({
    email: "",
    user_type: "staff",
    first_name: "",
    last_name: "",
    expires_days: "30",
  });

  // Use hooks instead of direct Supabase calls
  const { data: whitelistedEmails, isLoading, error, refetch } = useEmailWhitelist();
  const addEmailMutation = useAddEmailWhitelist();
  const deleteEmailMutation = useDeleteEmailWhitelist();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    // Validate email
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      toast({
        title: "Invalid Email",
        description: "Please enter a valid email address",
        variant: "destructive",
      });
      return;
    }

    addEmailMutation.mutate(formData, {
      onSuccess: () => {
        toast({
          title: "Email Added",
          description: "The email has been added to the whitelist",
        });
        setIsDialogOpen(false);
        setFormData({
          email: "",
          user_type: "staff",
          first_name: "",
          last_name: "",
          expires_days: "30",
        });
      },
      onError: (error: Error) => {
        toast({
          title: "Error",
          description: error.message || "Failed to add email",
          variant: "destructive",
        });
      },
    });
  };

  const _handleDelete = (id: string) => {
    deleteEmailMutation.mutate(id, {
      onSuccess: () => {
        toast({
          title: "Email Removed",
          description: "The email has been removed from the whitelist",
        });
      },
      onError: (error: Error) => {
        toast({
          title: "Error",
          description: error.message || "Failed to remove email",
          variant: "destructive",
        });
      },
    });
  };

  // INV-TRUTH-001: a rejected whitelist read is not an empty list or a safe writable form.
  if (error) return <DashboardLayout><ErrorState error={error} retry={() => { void refetch(); }} /></DashboardLayout>;

  return (
    <DashboardLayout>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>Email Whitelist Management</Box>
            <Box component="p" sx={{ fontSize: '1rem', color: 'text.secondary', mt: 0.5 }}>
              Manage pre-approved institutional emails for staff and students
            </Box>
          </Box>

          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button sx={{ minHeight: '44px', flexShrink: 0 }}>
                <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
                Add Email
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add Email to Whitelist</DialogTitle>
                <DialogDescription>
                  Pre-approve an institutional email for signup
                </DialogDescription>
              </DialogHeader>

              <Box component="form" onSubmit={handleSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  <Label htmlFor="user_type">User Type</Label>
                  <Select
                    value={formData.user_type}
                    onValueChange={(value) => setFormData({ ...formData, user_type: value })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="staff">Staff</SelectItem>
                      <SelectItem value="student">Student</SelectItem>
                    </SelectContent>
                  </Select>
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  <Label htmlFor="email">Institutional Email</Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="user@school.edu"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    required
                  />
                </Box>

                <Box sx={{ display: 'grid', gridTemplateColumns: { sm: 'repeat(2, 1fr)' }, gap: 3 }}>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                    <Label htmlFor="first_name">First Name</Label>
                    <Input
                      id="first_name"
                      placeholder="John"
                      value={formData.first_name}
                      onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
                      required
                    />
                  </Box>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                    <Label htmlFor="last_name">Last Name</Label>
                    <Input
                      id="last_name"
                      placeholder="Doe"
                      value={formData.last_name}
                      onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
                      required
                    />
                  </Box>
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  <Label htmlFor="expires_days">Expiry (days)</Label>
                  <Input
                    id="expires_days"
                    type="number"
                    min="1"
                    max="365"
                    placeholder="30"
                    value={formData.expires_days}
                    onChange={(e) => setFormData({ ...formData, expires_days: e.target.value })}
                  />
                  <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                    Leave blank for no expiry
                  </Box>
                </Box>

                <DialogFooter sx={{ gap: 1 }}>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setIsDialogOpen(false)}
                    sx={{ minHeight: '44px', flex: 1 }}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={addEmailMutation.isPending}
                    sx={{ minHeight: '44px', flex: 1 }}
                  >
                    {addEmailMutation.isPending && <CircularProgress size={16} sx={{ mr: 1 }} />}
                    Add Email
                  </Button>
                </DialogFooter>
              </Box>
            </DialogContent>
          </Dialog>
        </Box>

        <Card>
          <CardHeader>
            <CardTitle>Whitelisted Emails</CardTitle>
            <CardDescription>
              Emails that are pre-approved for creating accounts
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
                <CircularProgress size={32} />
              </Box>
            ) : whitelistedEmails && whitelistedEmails.length > 0 ? (
              <Box sx={{ overflowX: 'auto' }}>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead sx={{ fontSize: '0.875rem' }}>Email</TableHead>
                      <TableHead sx={{ fontSize: '0.875rem' }}>Name</TableHead>
                      <TableHead sx={{ fontSize: '0.875rem' }}>Type</TableHead>
                      <TableHead sx={{ fontSize: '0.875rem' }}>Status</TableHead>
                      <TableHead sx={{ fontSize: '0.875rem' }}>Expires</TableHead>
                      <TableHead sx={{ textAlign: 'right', fontSize: '0.875rem' }}>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {whitelistedEmails.map((email) => (
                      <TableRow key={email.id}>
                        <TableCell sx={{ fontWeight: 500, fontSize: '0.875rem' }}>{email.email}</TableCell>
                        <TableCell sx={{ fontSize: '0.875rem' }}>
                          {email.first_name} {email.last_name}
                        </TableCell>
                        <TableCell sx={{ textTransform: 'capitalize', fontSize: '0.875rem' }}>{email.user_type}</TableCell>
                        <TableCell>
                          {email.used ? (
                            <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5, color: 'success.main', fontSize: '0.875rem' }}>
                              <CheckCircleIcon sx={{ height: 16, width: 16 }} />
                              Used
                            </Box>
                          ) : (
                            <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5, color: 'primary.main', fontSize: '0.875rem' }}>
                              <CancelIcon sx={{ height: 16, width: 16 }} />
                              Available
                            </Box>
                          )}
                        </TableCell>
                        <TableCell sx={{ fontSize: '0.875rem' }}>
                          {email.expires_at
                            ? new Date(email.expires_at).toLocaleDateString()
                            : "Never"}
                        </TableCell>
                        <TableCell sx={{ textAlign: 'right' }}>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => deleteEmailMutation.mutate(email.id)}
                            disabled={deleteEmailMutation.isPending}
                            sx={{ minHeight: '36px', minWidth: '36px' }}
                            aria-label={`Delete ${email.email}`}
                          >
                            <DeleteIcon sx={{ height: 16, width: 16 }} />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Box>
            ) : (
              <Box sx={{ textAlign: 'center', py: 6, fontSize: '1.25rem', color: 'text.secondary' }}>
                No whitelisted emails yet. Add one to get started.
              </Box>
            )}
          </CardContent>
        </Card>
      </Box>
    </DashboardLayout>
  );
}
