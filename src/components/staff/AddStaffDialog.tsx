import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useDepartments } from "@/hooks/useDepartments";
import { createInvitation } from "@/lib/auth/invitations";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { prodConsole } from "@/lib/production-logger";
import { USER_ROLES } from "@/lib/constants/roles";
import { useQuotaCheck, QUOTA_KEYS } from "@/hooks/useQuotaCheck";

const staffSchema = z
  .object({
    full_name: z.string().min(2, "Full name is required"),
    email: z.string().email("Invalid email").optional().or(z.literal("")),
    phone: z.string().optional().or(z.literal("")),
    role: z.string().min(1, "Role is required"),
    department_id: z.string().optional().nullable(),
    hire_date: z.string().min(1, "Hire date is required"),
  })
  .superRefine((data, ctx) => {
    if (data.role === "hod" && !data.department_id) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["department_id"],
        message: "Department is required for Head of Department",
      });
    }
  });

type StaffFormData = z.infer<typeof staffSchema>;

interface AddStaffDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

// Use canonical STAFF_ROLES from enums.ts - maps value/label format

export function AddStaffDialog({ open, onOpenChange }: AddStaffDialogProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  const { data: departments = [], isLoading: isDepartmentsLoading } =
    useDepartments();
  const { checkQuota, isChecking } = useQuotaCheck();

  const form = useForm<StaffFormData>({
    resolver: zodResolver(staffSchema),
    defaultValues: {
      full_name: "",
      email: "",
      phone: "",
      role: "",
      department_id: "",
      hire_date: new Date().toISOString().split("T")[0],
    },
  });

  const onSubmit = async (data: StaffFormData) => {
    try {
      // Check quota before allowing staff creation
      const quotaStatus = await checkQuota(QUOTA_KEYS.MAX_STAFF, 1, {
        showToast: true,
        customMessage:
          "You've reached your staff limit. Upgrade your plan to add more staff members.",
      });

      if (!quotaStatus.allowed) {
        return; // Quota exceeded, don't proceed
      }

      // Preflight: ensure school context exists
      if (!profile?.school_id) {
        toast({
          title: "School Context Required",
          description:
            "You must have a school assigned to add staff. Contact your administrator.",
          variant: "destructive",
        });
        return;
      }

      // Validate department_id if HOD role
      if (data.role === "hod" && !data.department_id) {
        toast({
          title: "Department Required",
          description: "Head of Department must have a department assigned.",
          variant: "destructive",
        });
        return;
      }

      // Validate email format if provided
      if (
        data.email &&
        data.email.trim() &&
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)
      ) {
        toast({
          title: "Invalid Email",
          description:
            "Please provide a valid email address or leave it empty.",
          variant: "destructive",
        });
        return;
      }

      // Generate a safe username for placeholder email and invitation
      const username = data.full_name
        .toLowerCase()
        .replace(/\s+/g, ".")
        .replace(/[^a-z0-9._-]/g, "");

      prodConsole.log("Creating staff with data:", {
        full_name: data.full_name,
        email:
          (data.email && data.email.trim()) ||
          `${username}-${Date.now()}@temp.local`,
        phone: data.phone || "",
        role: data.role,
        department_id: data.department_id || null,
        hire_date: data.hire_date,
      });

      // Step 1: Create staff in database first (DB-first approach)
      const { data: dbResult, error: dbError } = await supabase.rpc(
        "create_staff_member_atomic",
        {
          p_full_name: data.full_name,
          p_email:
            (data.email && data.email.trim()) ||
            `${username}-${Date.now()}@temp.local`,
          p_phone: data.phone || "",
          p_role: data.role,
          p_department_id: data.department_id || "",
          p_hire_date: data.hire_date,
        }
      );

      const result = dbResult as {
        success?: boolean;
        error?: string;
        staff_id?: string;
        profile_id?: string;
      };

      if (dbError || !result?.success) {
        const errorMsg =
          result?.error || dbError?.message || "Failed to create staff member";
        prodConsole.error("DB Error details:", { dbError, result, data });

        // Provide user-friendly error messages
        if (
          errorMsg.includes("foreign key") &&
          errorMsg.includes("department")
        ) {
          toast({
            title: "Invalid Department",
            description:
              "The selected department is invalid. Please refresh the page and try again.",
            variant: "destructive",
          });
        } else if (errorMsg.includes("principal already exists")) {
          toast({
            title: "Principal Already Exists",
            description: "This school already has a principal assigned.",
            variant: "destructive",
          });
        } else if (
          errorMsg.includes("duplicate") ||
          errorMsg.includes("already exists")
        ) {
          toast({
            title: "Duplicate Entry",
            description:
              "A staff member with this email or employee number already exists.",
            variant: "destructive",
          });
        } else {
          toast({
            title: "Failed to Create Staff",
            description: errorMsg,
            variant: "destructive",
          });
        }
        return;
      }

      // Invalidate immediately so staff appears in directory
      queryClient.invalidateQueries({ queryKey: ["staff"] });

      // Step 2: Optionally create invitation for login (skip if no contact info)
      if (!data.email && !data.phone) {
        toast({
          title: "Staff Created",
          description: `${data.full_name} added to directory. No invitation sent (no email/phone).`,
        });
        form.reset();
        onOpenChange(false);
        return;
      }

      try {
        const inviteResult = await createInvitation({
          username,
          display_name: data.full_name,
          email: data.email || undefined,
          phone: data.phone || undefined,
          role: data.role,
          department_id: data.department_id || undefined,
          tenant_note: `Staff member - Hire date: ${data.hire_date}`,
        });

        queryClient.invalidateQueries({ queryKey: ["staff-invitations"] });

        if (inviteResult.success) {
          toast({
            title: "Staff Created",
            description: `${data.full_name} added. Temp password: ${inviteResult.tempPassword}`,
            duration: 10000,
          });
        } else {
          toast({
            title: "Staff Created (Invitation Failed)",
            description: `${data.full_name} added to directory, but invitation failed: ${inviteResult.error}`,
          });
        }
      } catch (inviteError: unknown) {
        // Staff was created, just invitation failed
        prodConsole.warn("Invitation error:", inviteError);
        toast({
          title: "Staff Created",
          description: `${data.full_name} added to directory (invitation not sent)`,
        });
      }

      form.reset();
      onOpenChange(false);
    } catch (error: unknown) {
      prodConsole.error("Staff creation error:", error);
      toast({
        title: "Error",
        description:
          (error instanceof Error ? error.message : String(error)) ||
          "Failed to create staff member",
        variant: "destructive",
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[85vh] flex flex-col p-4">
        <DialogHeader className="pb-2 flex-shrink-0">
          <DialogTitle className="text-lg">Add Staff Member</DialogTitle>
          <DialogDescription className="text-xs">
            Create invitation with temporary credentials.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="flex flex-col flex-1 min-h-0"
          >
            <div className="space-y-2 overflow-y-auto flex-1 pr-2 -mr-2">
              <FormField
                control={form.control}
                name="full_name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs">Full Name</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="John Smith"
                        {...field}
                        className="h-8 text-sm"
                      />
                    </FormControl>
                    <FormMessage className="text-xs" />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs">Email (Optional)</FormLabel>
                    <FormControl>
                      <Input
                        type="email"
                        placeholder="john.smith@school.com"
                        {...field}
                        className="h-8 text-sm"
                      />
                    </FormControl>
                    <FormMessage className="text-xs" />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="phone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs">Phone (Optional)</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="+254712345678"
                        {...field}
                        className="h-8 text-sm"
                      />
                    </FormControl>
                    <FormMessage className="text-xs" />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="role"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs">Role</FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      defaultValue={field.value}
                    >
                      <FormControl>
                        <SelectTrigger className="h-8 text-sm">
                          <SelectValue placeholder="Select role" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {USER_ROLES.map((role) => (
                          <SelectItem
                            key={role.value}
                            value={role.value}
                            className="text-sm"
                          >
                            {role.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage className="text-xs" />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="department_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs">
                      Department (Optional)
                    </FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      value={field.value ?? undefined}
                    >
                      <FormControl>
                        <SelectTrigger
                          className="h-8 text-sm"
                          disabled={isDepartmentsLoading}
                        >
                          <SelectValue
                            placeholder={
                              isDepartmentsLoading
                                ? "Loading departments..."
                                : departments.length === 0
                                ? "No departments found"
                                : "Select department"
                            }
                          />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {departments.length === 0 ? (
                          <SelectItem
                            value="no-dept"
                            disabled
                            className="text-sm text-muted-foreground"
                          >
                            No departments available
                          </SelectItem>
                        ) : (
                          departments?.map((dept, index: number) => {
                            const deptId = dept.id;
                            const deptName = dept.name || "Unknown";
                            const deptCode = dept.code || "";
                            // Use deptId if available, otherwise fallback to index-based key
                            const key = deptId || `dept-${index}`;
                            const value = deptId || "";

                            return (
                              <SelectItem
                                key={key}
                                value={value}
                                className="text-sm"
                              >
                                {deptName} ({deptCode})
                              </SelectItem>
                            );
                          })
                        )}
                      </SelectContent>
                    </Select>
                    <FormMessage className="text-xs" />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="hire_date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs">Hire Date</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} className="h-8 text-sm" />
                    </FormControl>
                    <FormMessage className="text-xs" />
                  </FormItem>
                )}
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 flex-shrink-0">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                size="sm"
                className="h-8 text-xs"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={form.formState.isSubmitting || isChecking}
                size="sm"
                className="h-8 text-xs"
              >
                {isChecking
                  ? "Checking..."
                  : form.formState.isSubmitting
                  ? "Creating..."
                  : "Create & Invite"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
