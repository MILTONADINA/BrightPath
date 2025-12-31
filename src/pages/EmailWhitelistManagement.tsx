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
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

interface EmailWhitelist {
  id: string;
  email: string;
  user_type: string;
  first_name: string;
  last_name: string;
  used: boolean;
  used_at: string | null;
  expires_at: string | null;
  created_at: string;
}

export default function EmailWhitelistManagement() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const [formData, setFormData] = useState({
    email: "",
    user_type: "staff",
    first_name: "",
    last_name: "",
    expires_days: "30",
  });

  // Fetch whitelisted emails
  const { data: whitelistedEmails, isLoading } = useQuery({
    queryKey: ["email_whitelist", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      const { data, error } = await supabase
        .from("email_whitelist")
        .select("id, email, user_type, first_name, last_name, used, used_at, expires_at, created_at, tenant_id, school_id, approved_by")
        .eq("tenant_id", profile.tenant_id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return (data || []) as EmailWhitelist[];
    },
    enabled: !!profile?.tenant_id,
  });

  // Add email mutation
  const addEmailMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      if (!profile?.tenant_id) {
        toast.error("Unable to add email: Missing tenant information");
        return;
      }

      const expiresAt = data.expires_days
        ? new Date(Date.now() + parseInt(data.expires_days) * 24 * 60 * 60 * 1000).toISOString()
        : null;

      const { error } = await supabase.from("email_whitelist").insert({
        email: data.email,
        user_type: data.user_type,
        first_name: data.first_name,
        last_name: data.last_name,
        tenant_id: profile.tenant_id,
        school_id: profile.school_id,
        approved_by: profile.id,
        expires_at: expiresAt,
      });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["email_whitelist"] });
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

  // Delete email mutation
  const deleteEmailMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("email_whitelist")
        .delete()
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["email_whitelist"] });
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

    addEmailMutation.mutate(formData);
  };

  return (
    <DashboardLayout>
      <div className="space-y-8 sm:space-y-6">
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-6 sm:gap-4">
          <div className="min-w-0 flex-1">
            <h1 className="text-5xl sm:text-3xl font-bold truncate">Email Whitelist Management</h1>
            <p className="text-xl sm:text-base text-muted-foreground mt-3 sm:mt-1">
              Manage pre-approved institutional emails for staff and students
            </p>
          </div>

          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button className="touch-manipulation min-h-[56px] sm:min-h-[44px] w-full sm:w-auto shrink-0">
                <AddIcon className="mr-3 sm:mr-2 h-6 w-6 sm:h-4 sm:w-4" />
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

              <form onSubmit={handleSubmit} className="space-y-6 sm:space-y-4">
                <div className="space-y-3 sm:space-y-2">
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
                </div>

                <div className="space-y-3 sm:space-y-2">
                  <Label htmlFor="email">Institutional Email</Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="user@school.edu"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    required
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 sm:gap-4">
                  <div className="space-y-3 sm:space-y-2">
                    <Label htmlFor="first_name">First Name</Label>
                    <Input
                      id="first_name"
                      placeholder="John"
                      value={formData.first_name}
                      onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
                      required
                    />
                  </div>
                  <div className="space-y-3 sm:space-y-2">
                    <Label htmlFor="last_name">Last Name</Label>
                    <Input
                      id="last_name"
                      placeholder="Doe"
                      value={formData.last_name}
                      onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
                      required
                    />
                  </div>
                </div>

                <div className="space-y-3 sm:space-y-2">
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
                  <p className="text-sm sm:text-xs text-muted-foreground">
                    Leave blank for no expiry
                  </p>
                </div>

                <DialogFooter className="gap-3 sm:gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setIsDialogOpen(false)}
                    className="touch-manipulation min-h-[56px] sm:min-h-[44px] flex-1 sm:flex-initial"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={addEmailMutation.isPending}
                    className="touch-manipulation min-h-[56px] sm:min-h-[44px] flex-1 sm:flex-initial"
                  >
                    {addEmailMutation.isPending && <CircularProgress className="mr-3 sm:mr-2 h-6 w-6 sm:h-4 sm:w-4 animate-spin" />}
                    Add Email
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Whitelisted Emails</CardTitle>
            <CardDescription>
              Emails that are pre-approved for creating accounts
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="flex justify-center py-12 sm:py-8">
                <CircularProgress className="h-12 w-12 sm:h-8 sm:w-8 animate-spin" />
              </div>
            ) : whitelistedEmails && whitelistedEmails.length > 0 ? (
              <div className="overflow-x-auto -mx-8 sm:-mx-6">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-lg sm:text-sm">Email</TableHead>
                      <TableHead className="text-lg sm:text-sm">Name</TableHead>
                      <TableHead className="text-lg sm:text-sm">Type</TableHead>
                      <TableHead className="text-lg sm:text-sm">Status</TableHead>
                      <TableHead className="text-lg sm:text-sm">Expires</TableHead>
                      <TableHead className="text-right text-lg sm:text-sm">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {whitelistedEmails.map((email) => (
                      <TableRow key={email.id}>
                        <TableCell className="font-medium text-base sm:text-sm">{email.email}</TableCell>
                        <TableCell className="text-base sm:text-sm">
                          {email.first_name} {email.last_name}
                        </TableCell>
                        <TableCell className="capitalize text-base sm:text-sm">{email.user_type}</TableCell>
                        <TableCell>
                          {email.used ? (
                            <span className="flex items-center gap-2 sm:gap-1 text-green-600 text-base sm:text-sm">
                              <CheckCircleIcon className="h-6 w-6 sm:h-4 sm:w-4" />
                              Used
                            </span>
                          ) : (
                            <span className="flex items-center gap-2 sm:gap-1 text-blue-600 text-base sm:text-sm">
                              <CancelIcon className="h-6 w-6 sm:h-4 sm:w-4" />
                              Available
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="text-base sm:text-sm">
                          {email.expires_at
                            ? new Date(email.expires_at).toLocaleDateString()
                            : "Never"}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => deleteEmailMutation.mutate(email.id)}
                            disabled={deleteEmailMutation.isPending}
                            className="touch-manipulation min-h-[48px] min-w-[48px] sm:min-h-[36px] sm:min-w-[36px]"
                          >
                            <DeleteIcon className="h-6 w-6 sm:h-4 sm:w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <div className="text-center py-12 sm:py-8 text-xl sm:text-base text-muted-foreground">
                No whitelisted emails yet. Add one to get started.
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
