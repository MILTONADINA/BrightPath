import Box from "@mui/material/Box";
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
import { useCreateStaff } from "@/hooks/queries/useStaff";
import { createInvitation } from "@/lib/api/invitations";
import { useToast } from "@/hooks/useToast";
import { useQueryClient } from "@tanstack/react-query";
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
  const { mutate: createStaff } = useCreateStaff();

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

      // Step 1: Create Invitation (which creates the User account)
      let _userId: string | undefined;
      let tempPassword = "";
      let _inviteSuccess = false;

      // Prepare invitation data
      const inviteData = {
        username,
        display_name: data.full_name,
        email: data.email || undefined,
        phone: data.phone || undefined,
        role: data.role,
        department_id: data.department_id || undefined,
        tenant_note: `Staff member - Hire date: ${data.hire_date}`,
      };

      try {
        const inviteResult = await createInvitation(inviteData);

        if (!inviteResult.success) {
          throw new Error(inviteResult.error || "Failed to create user invitation");
        }

        _inviteSuccess = true;
        tempPassword = inviteResult.tempPassword || "";
        // Assuming invitation creation might return a user or we relay on email lookup.
        // If inviteResult.invitation has a userId, we'd use it. But interface doesn't show it.
        // We will proceed hoping backend looks up by email/username.

        queryClient.invalidateQueries({ queryKey: ["staff-invitations"] });

      } catch (inviteError: unknown) {
        const errMessage = inviteError instanceof Error ? inviteError.message : 'Unknown error';
        prodConsole.error("Invitation error:", inviteError);
        toast({
          title: "Invitation Failed",
          description: errMessage,
          variant: "destructive"
        });
        return; // specific exit
      }

      // Step 2: Create Staff in database via Backend API
      createStaff(
        {
          full_name: data.full_name,
          email: (data.email && data.email.trim()) || `${username}-${Date.now()}@temp.local`,
          phone: data.phone || "",
          designation: data.role, // Map role to designation
          department_id: data.department_id || null,
          hire_date: data.hire_date,
          // user_id: userId // If we had it.
        },
        {
          onSuccess: async (_createdStaff) => {
            toast({
              title: "Staff Created",
              description: `${data.full_name} added successfully. Temp Password: ${tempPassword}`,
              duration: 10000,
            });
            form.reset();
            onOpenChange(false);
          },
          onError: (error) => {
            prodConsole.error("Staff creation error:", error);
            // Ideally rollback invitation here?
            toast({
              title: "Staff Creation Failed",
              description: error.message + " (User account was created via invitation)",
              variant: "destructive",
            });
          }
        }
      );

    } catch (error: unknown) {
      // Catch synchronous errors if any
      prodConsole.error("Unexpected error:", error);
      toast({
        title: "Error",
        description: "An unexpected error occurred",
        variant: "destructive"
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: 'md', maxHeight: '85vh', display: 'flex', flexDirection: 'column', p: 2 }}>
        <DialogHeader sx={{ pb: 1, flexShrink: 0 }}>
          <DialogTitle sx={{ fontSize: '1.125rem' }}>Add Staff Member</DialogTitle>
          <DialogDescription sx={{ fontSize: '0.75rem' }}>
            Create invitation with temporary credentials.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <Box component="form"
            onSubmit={form.handleSubmit(onSubmit)}
            sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}
          >
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, overflowY: 'auto', flex: 1, pr: 1, mr: -1 }}>
              <FormField
                control={form.control}
                name="full_name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel sx={{ fontSize: '0.75rem' }}>Full Name</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="John Smith"
                        {...field}
                        sx={{ height: 32, fontSize: '0.875rem' }}
                      />
                    </FormControl>
                    <FormMessage sx={{ fontSize: '0.75rem' }} />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel sx={{ fontSize: '0.75rem' }}>Email (Optional)</FormLabel>
                    <FormControl>
                      <Input
                        type="email"
                        placeholder="john.smith@school.com"
                        {...field}
                        sx={{ height: 32, fontSize: '0.875rem' }}
                      />
                    </FormControl>
                    <FormMessage sx={{ fontSize: '0.75rem' }} />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="phone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel sx={{ fontSize: '0.75rem' }}>Phone (Optional)</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="+254712345678"
                        {...field}
                        sx={{ height: 32, fontSize: '0.875rem' }}
                      />
                    </FormControl>
                    <FormMessage sx={{ fontSize: '0.75rem' }} />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="role"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel sx={{ fontSize: '0.75rem' }}>Role</FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      defaultValue={field.value}
                    >
                      <FormControl>
                        <SelectTrigger sx={{ height: 32, fontSize: '0.875rem' }}>
                          <SelectValue placeholder="Select role" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {USER_ROLES.map((role) => (
                          <SelectItem
                            key={role.value}
                            value={role.value}
                            sx={{ fontSize: '0.875rem' }}
                          >
                            {role.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage sx={{ fontSize: '0.75rem' }} />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="department_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel sx={{ fontSize: '0.75rem' }}>
                      Department (Optional)
                    </FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      value={field.value ?? undefined}
                    >
                      <FormControl>
                        <SelectTrigger
                          sx={{ height: 32, fontSize: '0.875rem' }}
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
                            sx={{ fontSize: '0.875rem', color: 'text.secondary' }}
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
                                sx={{ fontSize: '0.875rem' }}
                              >
                                {deptName} ({deptCode})
                              </SelectItem>
                            );
                          })
                        )}
                      </SelectContent>
                    </Select>
                    <FormMessage sx={{ fontSize: '0.75rem' }} />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="hire_date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel sx={{ fontSize: '0.75rem' }}>Hire Date</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} sx={{ height: 32, fontSize: '0.875rem' }} />
                    </FormControl>
                    <FormMessage sx={{ fontSize: '0.75rem' }} />
                  </FormItem>
                )}
              />
            </Box>

            <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, pt: 1.5, flexShrink: 0 }}>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                size="sm"
                sx={{ height: 32, fontSize: '0.75rem' }}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={form.formState.isSubmitting || isChecking}
                size="sm"
                sx={{ height: 32, fontSize: '0.75rem' }}
              >
                {isChecking
                  ? "Checking..."
                  : form.formState.isSubmitting
                    ? "Creating..."
                    : "Create & Invite"}
              </Button>
            </Box>
          </Box>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
