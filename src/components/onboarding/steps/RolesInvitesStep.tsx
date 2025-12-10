import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Analytics } from "@/lib/analytics";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Loader2, Plus, Trash2, Send, CheckCircle2 } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { BulkUserImportDialog } from "@/components/admin/BulkUserImportDialog";
import type { OnboardingStepProps } from "@/types/onboarding";
import { USER_ROLES } from "@/lib/constants/roles";

const inviteSchema = z.object({
  email: z.string().email("Invalid email address"),
  role: z.string().min(1, "Role is required"),
  channel: z.enum(["email", "sms", "whatsapp"]),
});

type InviteForm = z.infer<typeof inviteSchema>;

interface Invite extends InviteForm {
  id: string;
  status: "pending" | "sent" | "failed";
}

export function RolesInvitesStep({
  onNext,
  onSkip,
  correlationId,
}: OnboardingStepProps) {
  const [invites, setInvites] = useState<Invite[]>([]);
  const [isSending, setIsSending] = useState(false);
  const [sentCount, setSentCount] = useState(0);
  const { toast } = useToast();

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<InviteForm>({
    resolver: zodResolver(inviteSchema),
    defaultValues: {
      role: "teacher",
      channel: "email",
    },
  });

  const selectedRole = watch("role") as string | undefined;
  const selectedChannel = watch("channel") as string | undefined;

  // Type-safe handlers for Select components
  // Type-safe handlers for Select components
  const handleRoleChange = (value: string): void => {
    setValue("role", value, { shouldValidate: true });
  };

  const handleChannelChange = (value: string): void => {
    if (value === "email" || value === "sms" || value === "whatsapp") {
      setValue("channel", value as "sms" | "email" | "whatsapp", {
        shouldValidate: true,
      });
    }
  };

  const addInvite = (data: InviteForm) => {
    const newInvite: Invite = {
      ...data,
      id: crypto.randomUUID(),
      status: "pending",
    };
    setInvites([...invites, newInvite]);
    reset();
    toast({
      title: "Invite Added",
      description: `Added ${data.email} to invite list`,
    });
  };

  const removeInvite = (id: string) => {
    setInvites(invites.filter((inv) => inv.id !== id));
  };

  const sendInvites = async () => {
    if (invites.length === 0) {
      toast({
        title: "No Invites",
        description: "Add at least one invite before sending",
        variant: "destructive",
      });
      return;
    }

    setIsSending(true);
    let successCount = 0;

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        toast({
          title: "Authentication Required",
          description: "Please log in to send invitations.",
          variant: "destructive",
        });
        return;
      }

      for (const invite of invites) {
        try {
          // Generate invitation token
          const invitationToken = crypto.randomUUID();

          // Generate temporary password
          const tempPassword =
            Math.random().toString(36).slice(-8) +
            Math.random().toString(36).slice(-8).toUpperCase() +
            "!@#";

          // Create invitation via edge function
          const { data, error: inviteError } = await supabase.functions.invoke(
            "create-invitation",
            {
              body: {
                email: invite.email,
                role: invite.role,
                username: invite.email.split("@")[0],
                display_name: invite.email.split("@")[0],
                temp_password: tempPassword,
                invitation_token: invitationToken,
                expires_at: new Date(
                  Date.now() + 7 * 24 * 60 * 60 * 1000
                ).toISOString(), // 7 days
                channel: invite.channel,
              },
            }
          );

          if (inviteError || !data?.success) {
            throw new Error(
              data?.error ||
                inviteError?.message ||
                "Failed to create invitation"
            );
          }

          setInvites((prev) =>
            prev.map((inv) =>
              inv.id === invite.id ? { ...inv, status: "sent" } : inv
            )
          );

          successCount++;
        } catch (error) {
          const { prodConsole } = await import("@/lib/production-logger");
          prodConsole.error("Failed to send invite:", error);
          setInvites((prev) =>
            prev.map((inv) =>
              inv.id === invite.id ? { ...inv, status: "failed" } : inv
            )
          );
        }
      }

      setSentCount(successCount);

      const channels = [...new Set(invites.map((inv) => inv.channel))];
      await Analytics.trackInvitesSent(successCount, channels, correlationId);

      toast({
        title: "Invites Sent",
        description: `Successfully sent ${successCount} of ${invites.length} invites`,
      });
    } catch (error: unknown) {
      toast({
        title: "Error",
        description:
          (error instanceof Error ? error.message : String(error)) ||
          "Failed to send invites",
        variant: "destructive",
      });
    } finally {
      setIsSending(false);
    }
  };

  const [bulkImportOpen, setBulkImportOpen] = useState(false);

  const bulkImport = () => {
    setBulkImportOpen(true);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Invite Team Members</CardTitle>
          <CardDescription>
            Add staff members and assign roles. They'll receive invitations to
            join the platform.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <form onSubmit={handleSubmit(addInvite)} className="space-y-4">
            <div className="grid gap-4 md:grid-cols-3">
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="email">Email Address *</Label>
                <Input
                  id="email"
                  type="email"
                  {...register("email")}
                  placeholder="teacher@school.com"
                  aria-invalid={!!errors.email}
                />
                {errors.email && (
                  <p className="text-sm text-destructive">
                    {errors.email.message}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="role">Role *</Label>
                <Select value={selectedRole} onValueChange={handleRoleChange}>
                  <SelectTrigger id="role">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {USER_ROLES.map((role) => (
                      <SelectItem key={role.value} value={role.value}>
                        {role.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex items-end gap-2">
              <div className="flex-1 space-y-2">
                <Label htmlFor="channel">Invitation Channel</Label>
                <Select
                  value={selectedChannel}
                  onValueChange={handleChannelChange}
                >
                  <SelectTrigger id="channel">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="email">Email</SelectItem>
                    <SelectItem value="sms">SMS</SelectItem>
                    <SelectItem value="whatsapp">WhatsApp</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button type="submit">
                <Plus className="h-4 w-4 mr-2" />
                Add to List
              </Button>
              <Button type="button" variant="outline" onClick={bulkImport}>
                Bulk Import
              </Button>
            </div>
          </form>

          {invites.length > 0 && (
            <>
              <div className="border rounded-lg">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Email</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>Channel</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="w-[50px]"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {invites.map((invite) => (
                      <TableRow key={invite.id}>
                        <TableCell className="font-medium">
                          {invite.email}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">
                            {USER_ROLES.find((r) => r.value === invite.role)
                              ?.label || invite.role}
                          </Badge>
                        </TableCell>
                        <TableCell>{invite.channel}</TableCell>
                        <TableCell>
                          {invite.status === "sent" && (
                            <Badge variant="default">
                              <CheckCircle2 className="h-3 w-3 mr-1" />
                              Sent
                            </Badge>
                          )}
                          {invite.status === "failed" && (
                            <Badge variant="destructive">Failed</Badge>
                          )}
                          {invite.status === "pending" && (
                            <Badge variant="secondary">Pending</Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          {invite.status === "pending" && (
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => removeInvite(invite.id)}
                              aria-label={`Remove invitation for ${invite.email}`}
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {sentCount > 0 && (
                <Alert>
                  <CheckCircle2 className="h-4 w-4" />
                  <AlertDescription>
                    Successfully sent {sentCount} invitations
                  </AlertDescription>
                </Alert>
              )}

              <div className="flex gap-2 justify-end">
                <Button
                  onClick={sendInvites}
                  disabled={
                    isSending ||
                    invites.every((inv) => inv.status !== "pending")
                  }
                >
                  {isSending ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="mr-2 h-4 w-4" />
                  )}
                  Send All Invites
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center justify-end gap-2">
            {onSkip && (
              <Button
                variant="outline"
                onClick={() => onSkip("Will invite manually")}
              >
                Skip for Now
              </Button>
            )}
            <Button onClick={onNext}>Continue</Button>
          </div>
        </CardContent>
      </Card>

      <BulkUserImportDialog
        open={bulkImportOpen}
        onOpenChange={setBulkImportOpen}
      />
    </div>
  );
}
