import { useState } from "react";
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
import { Loader2, Plus, Trash2, CheckCircle, XCircle } from "lucide-react";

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
        .select("*")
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
      if (!profile?.tenant_id) throw new Error("No tenant ID");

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
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold">Email Whitelist Management</h1>
            <p className="text-muted-foreground mt-1">
              Manage pre-approved institutional emails for staff and students
            </p>
          </div>

          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="mr-2 h-4 w-4" />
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

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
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

                <div className="space-y-2">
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

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="first_name">First Name</Label>
                    <Input
                      id="first_name"
                      placeholder="John"
                      value={formData.first_name}
                      onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
                      required
                    />
                  </div>
                  <div className="space-y-2">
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

                <div className="space-y-2">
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
                  <p className="text-xs text-muted-foreground">
                    Leave blank for no expiry
                  </p>
                </div>

                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={addEmailMutation.isPending}>
                    {addEmailMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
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
              <div className="flex justify-center py-8">
                <Loader2 className="h-8 w-8 animate-spin" />
              </div>
            ) : whitelistedEmails && whitelistedEmails.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Email</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Expires</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {whitelistedEmails.map((email) => (
                    <TableRow key={email.id}>
                      <TableCell className="font-medium">{email.email}</TableCell>
                      <TableCell>
                        {email.first_name} {email.last_name}
                      </TableCell>
                      <TableCell className="capitalize">{email.user_type}</TableCell>
                      <TableCell>
                        {email.used ? (
                          <span className="flex items-center gap-1 text-green-600">
                            <CheckCircle className="h-4 w-4" />
                            Used
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 text-blue-600">
                            <XCircle className="h-4 w-4" />
                            Available
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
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
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                No whitelisted emails yet. Add one to get started.
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
