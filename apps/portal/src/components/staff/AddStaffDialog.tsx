import Box from "@mui/material/Box";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Form } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { useDepartments } from "@/hooks/useDepartments";
import { useCreateStaff } from "@/hooks/queries/useStaff";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/contexts/AuthContext";
import { prodConsole } from "@/lib/production-logger";
import { useQuotaCheck, QUOTA_KEYS } from "@/hooks/useQuotaCheck";
import { staffSchema, type StaffFormData } from "./addStaffSchema";
import { AddStaffFormFields } from "./AddStaffFormFields";
import { staffInvitationSuccessDescription } from "./invitation-delivery-copy";
import { getGrantableStaffRoleOptions } from "@/lib/constants/roles";
import { OfflineFormBoundary } from "@/components/offline/OfflineFormBoundary";

interface AddStaffDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AddStaffDialog({ open, onOpenChange }: AddStaffDialogProps) {
  const { toast } = useToast();
  const { profile, roles } = useAuth();
  const roleOptions = getGrantableStaffRoleOptions(roles.map(({ role }) => role));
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
      hire_date: "",
    },
  });

  const onSubmit = async (data: StaffFormData) => {
    try {
      const quotaStatus = await checkQuota(QUOTA_KEYS.MAX_STAFF, 1, {
        showToast: true,
        customMessage:
          "You've reached your staff limit. Upgrade your plan to add more staff members.",
      });

      if (!quotaStatus.allowed) return;

      if (!profile?.school_id) {
        toast({
          title: "School Context Required",
          description: "You must have a school assigned to add staff. Contact your administrator.",
          variant: "destructive",
        });
        return;
      }

      if (data.role === "hod" && !data.department_id) {
        toast({
          title: "Department Required",
          description: "Head of Department must have a department assigned.",
          variant: "destructive",
        });
        return;
      }

      prodConsole.log("Creating staff with data:", {
        full_name: data.full_name,
        email: data.email,
        phone: data.phone || "",
        role: data.role,
        department_id: data.department_id || null,
        hire_date: data.hire_date,
      });

      createStaff(
        {
          // CreateStaffDto is camelCase; the global ValidationPipe
          // (forbidNonWhitelisted) 400s on snake_case keys. departmentId is an
          // optional @IsUUID — send undefined (not null) when unset.
          fullName: data.full_name,
          email: data.email,
          // phone is an optional @IsString — send undefined (never "") when
          // blank so the global ValidationPipe doesn't reject an empty string.
          phone: data.phone?.trim() || undefined,
          designation: data.role,
          role: data.role,
          departmentId: data.department_id || undefined,
          hireDate: data.hire_date,
        },
        {
          onSuccess: () => {
            toast({
              title: "Staff Created",
              description: staffInvitationSuccessDescription(data.full_name),
              duration: 10000,
            });
            form.reset();
            onOpenChange(false);
          },
          onError: (error) => {
            prodConsole.error("Staff creation error:", error);
            toast({
              title: "Staff Creation Failed",
              description: error.message,
              variant: "destructive",
            });
          }
        }
      );
    } catch (error: unknown) {
      prodConsole.error("Unexpected error:", error);
      toast({ title: "Error", description: "An unexpected error occurred", variant: "destructive" });
    }
  };

  const submitForm = form.handleSubmit(onSubmit);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: 'md', maxHeight: '85vh', display: 'flex', flexDirection: 'column', p: 2 }}>
        <DialogHeader sx={{ pb: 1, flexShrink: 0 }}>
          <DialogTitle sx={{ fontSize: '1.125rem' }}>Add Staff Member</DialogTitle>
          <DialogDescription sx={{ fontSize: '0.75rem' }}>
            Send a secure email link where the staff member creates their password.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <Box component="form"
            onSubmit={(e) => { void submitForm(e); /* onSubmit catches its own errors */ }}
            sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}
          >
            <AddStaffFormFields
              form={form}
              departments={departments}
              isDepartmentsLoading={isDepartmentsLoading}
              roleOptions={roleOptions}
            />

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
              <OfflineFormBoundary workflowId="staff.create" dataClass="staff_record"><Button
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
              </Button></OfflineFormBoundary>
            </Box>
          </Box>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
