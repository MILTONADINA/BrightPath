import { useState } from "react";
import Box from "@mui/material/Box";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import CheckIcon from "@mui/icons-material/Check";
import { useForm } from "react-hook-form";
import { zodFormResolver } from "@/lib/forms/zodFormResolver";
import { z } from "zod";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { InviteStepBasicInfo } from "./InviteStepBasicInfo";
import { InviteStepEmployment } from "./InviteStepEmployment";
import { isStaffRole, type StaffRoleOption } from "@/lib/constants/roles";

// Complete invite data matching bulk import CSV structure
const inviteSchema = z.object({
  full_name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Invalid email address"),
  phone: z.string().optional(),
  employee_number: z.string().optional(),
  hire_date: z.date({ error: "Hire date is required" }),
  role: z.string().min(1, "Role is required").refine(isStaffRole, "Select a valid staff role"),
  department_id: z.string().optional(),
  designation: z.string().optional(),
});

export type InviteFormData = z.infer<typeof inviteSchema>;

interface InviteUserWizardProps {
  open: boolean;
  onClose: () => void;
  onSave: (data: InviteFormData) => void;
  departments: Array<{ id: string; name: string }>;
  roleOptions: readonly StaffRoleOption[];
}

export function InviteUserWizard({
  open,
  onClose,
  onSave,
  departments = [],
  roleOptions,
}: InviteUserWizardProps) {
  const [step, setStep] = useState(1);
  const totalSteps = 2;

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
    reset,
  } = useForm<InviteFormData>({
    resolver: zodFormResolver(inviteSchema),
    defaultValues: {
      role: "teacher",
    },
  });

  const handleNext = () => {
    if (step < totalSteps) {
      setStep(step + 1);
    }
  };

  const handleBack = () => {
    if (step > 1) {
      setStep(step - 1);
    }
  };

  const onSubmit = (data: InviteFormData) => {
    onSave(data);
    reset();
    setStep(1);
    onClose();
  };

  const handleClose = () => {
    reset();
    setStep(1);
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent sx={{ maxWidth: '2xl', maxHeight: '90vh', overflowY: 'auto' }}>
        <DialogHeader>
          <DialogTitle>Add Staff Member</DialogTitle>
          <DialogDescription>
            Step {step} of {totalSteps}:{" "}
            {step === 1 && "Basic Information"}
            {step === 2 && "Employment Details"}
          </DialogDescription>
        </DialogHeader>

        {/* Progress Indicator */}
        <Box sx={{ display: 'flex', gap: 1, mb: 3 }}>
          {[1, 2].map((s) => (
            <Box
              key={s}
              sx={{ flex: 1, height: 8, borderRadius: '9999px', bgcolor: step >= s! ? 'primary.main' : 'action.disabledBackground' }}
            />
          ))}
        </Box>

        <form onSubmit={(e) => { void handleSubmit(onSubmit)(e); }}>
          {step === 1 && (
            <InviteStepBasicInfo register={register} errors={errors} />
          )}
          {step === 2 && (
            <InviteStepEmployment
              register={register}
              errors={errors}
              watch={watch}
              setValue={setValue}
              departments={departments}
              roleOptions={roleOptions}
            />
          )}

          {/* Navigation Buttons */}
          <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 3 }}>
            <Button
              type="button"
              variant="outline"
              onClick={handleBack}
              disabled={step === 1}
            >
              <ArrowBackIcon sx={{ height: 16, width: 16, mr: 1 }} />
              Back
            </Button>

            {step < totalSteps ? (
              <Button type="button" onClick={handleNext}>
                Next
                <ArrowForwardIcon sx={{ height: 16, width: 16, ml: 1 }} />
              </Button>
            ) : (
              <Button type="submit">
                <CheckIcon sx={{ height: 16, width: 16, mr: 1 }} />
                Add to Staff List
              </Button>
            )}
          </Box>
        </form>
      </DialogContent>
    </Dialog>
  );
}
