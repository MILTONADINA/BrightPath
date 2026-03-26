import { useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import PersonAddIcon from "@mui/icons-material/PersonAdd";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/useToast";
import { createInvitation } from "@/lib/api/invitations";
import { Box } from "@mui/material";

/**
 * DEPRECATED: Use InviteUserDialog instead
 * This component uses the old invitation system and is kept for backward compatibility
 */
export function UserInvitationForm() {
  const { toast } = useToast();
  const [isCreating, setIsCreating] = useState(false);
  
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<string>("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    setIsCreating(true);

    try {
      // Generate username from full name
      const username = fullName.toLowerCase().replace(/\s+/g, '.').replace(/[^a-z0-9._-]/g, '');
      
      const result = await createInvitation({
        username,
        display_name: fullName,
        email,
        phone,
        role,
        tenant_note: `Created via legacy form`
      });

      if (!result.success) {
        throw new Error(result.error || 'Failed to create invitation');
      }

      toast({
        title: "User Invited Successfully",
        description: `Temporary password: ${result.tempPassword}. Please share this securely with the user.`
      });

      // Reset form
      setFullName("");
      setEmail("");
      setPhone("");
      setRole("");
    } catch (error: unknown) {
      toast({
        title: "Error Creating Invitation",
        description: (error instanceof Error ? error.message : String(error)) || "Failed to create user invitation",
        variant: "destructive"
      });
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <PersonAddIcon sx={{ height: 20, width: 20, color: 'primary.main' }} />
          <CardTitle>Invite New User</CardTitle>
        </Box>
        <CardDescription>
          Add staff, students, or parents to your school. They will need to change their temporary password on first login.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Box component="form" onSubmit={handleSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'grid', gridTemplateColumns: { md: 'repeat(2, 1fr)' }, gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="full-name">Full Name *</Label>
              <Input
                id="full-name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="John Doe"
                required
              />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="email">Email Address *</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="user@school.edu"
                required
              />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="phone">Phone Number</Label>
              <Input
                id="phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+254700000000"
              />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="role">User Role *</Label>
              <Select value={role} onValueChange={setRole} required>
                <SelectTrigger id="role">
                  <SelectValue placeholder="Select role" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="teacher">Teacher</SelectItem>
                  <SelectItem value="student">Student</SelectItem>
                  <SelectItem value="parent">Parent</SelectItem>
                  <SelectItem value="hod">Head of Department</SelectItem>
                  <SelectItem value="exam_officer">Exam Officer</SelectItem>
                  <SelectItem value="finance">Finance Officer</SelectItem>
                </SelectContent>
              </Select>
            </Box>
          </Box>

          <Button type="submit" disabled={isCreating} sx={{ width: '100%' }}>
            {isCreating && <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />}
            Create Invitation
          </Button>
        </Box>
      </CardContent>
    </Card>
  );
}
