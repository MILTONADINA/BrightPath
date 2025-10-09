import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, UserPlus } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

export function UserInvitationForm() {
  const { toast } = useToast();
  const { profile } = useAuth();
  const [isCreating, setIsCreating] = useState(false);
  
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<string>("");
  const [temporaryPassword, setTemporaryPassword] = useState("");

  const generatePassword = () => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$%^&*";
    let password = "";
    for (let i = 0; i < 12; i++) {
      password += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setTemporaryPassword(password);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!profile?.tenant_id || !profile?.school_id) {
      toast({
        title: "Error",
        description: "Unable to determine your school. Please try again.",
        variant: "destructive"
      });
      return;
    }

    setIsCreating(true);

    try {
      // Call server function to create invitation with hashed password
      const { data, error: inviteError } = await supabase.rpc('create_user_invitation', {
        p_tenant_id: profile.tenant_id,
        p_school_id: profile.school_id,
        p_email: email,
        p_full_name: fullName,
        p_phone: phone || null,
        p_role: role as any,
        p_temporary_password: temporaryPassword,
        p_invited_by: profile.id
      });

      if (inviteError) throw inviteError;

      toast({
        title: "User Invited Successfully",
        description: `Temporary password: ${temporaryPassword}. Please share this securely with the user.`
      });

      // Reset form
      setFullName("");
      setEmail("");
      setPhone("");
      setRole("");
      setTemporaryPassword("");
    } catch (error: any) {
      toast({
        title: "Error Creating Invitation",
        description: error.message || "Failed to create user invitation",
        variant: "destructive"
      });
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <UserPlus className="h-5 w-5 text-primary" />
          <CardTitle>Invite New User</CardTitle>
        </div>
        <CardDescription>
          Add staff, students, or parents to your school. They will need to change their temporary password on first login.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="full-name">Full Name *</Label>
              <Input
                id="full-name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="John Doe"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email Address *</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="user@school.edu"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone">Phone Number</Label>
              <Input
                id="phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+254700000000"
              />
            </div>
            <div className="space-y-2">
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
            </div>
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="temp-password">Temporary Password *</Label>
            <div className="flex gap-2">
              <Input
                id="temp-password"
                type="text"
                value={temporaryPassword}
                onChange={(e) => setTemporaryPassword(e.target.value)}
                placeholder="Generate or enter password"
                required
              />
              <Button
                type="button"
                variant="outline"
                onClick={generatePassword}
              >
                Generate
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              User must change this password on first login
            </p>
          </div>

          <Button type="submit" disabled={isCreating} className="w-full">
            {isCreating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Create Invitation
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
