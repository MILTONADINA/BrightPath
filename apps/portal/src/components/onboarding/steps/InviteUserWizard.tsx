import { useState } from "react";
import Box from "@mui/material/Box";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import CheckIcon from "@mui/icons-material/Check";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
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
import { InviteStepTeaching } from "./InviteStepTeaching";

// Complete invite data matching bulk import CSV structure
const inviteSchema = z.object({
  full_name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Invalid email address"),
  phone: z.string().optional(),
  date_of_birth: z.date().optional(),
  gender: z.enum(["male", "female", "other"]).optional(),
  employee_number: z.string().optional(),
  hire_date: z.date().optional(),
  role: z.string().min(1, "Role is required"),
  department: z.string().optional(),
  specialization: z.string().optional(),
  qualification: z.string().optional(),
  subjects_taught: z.string().optional(),
  class_teacher_for: z.string().optional(),
  hod_for: z.string().optional(),
  channel: z.enum(["email", "sms", "whatsapp"]),
});

export type InviteFormData = z.infer<typeof inviteSchema>;

interface InviteUserWizardProps {
  open: boolean;
  onClose: () => void;
  onSave: (data: InviteFormData) => void;
  departments: Array<{ id: string; name: string }>;
  classes: Array<{ id: string; name: string }>;
}

export function InviteUserWizard({
  open,
  onClose,
  onSave,
  departments = [],
  classes = [],
}: InviteUserWizardProps) {
  const [step, setStep] = useState(1);
  const totalSteps = 3;

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
    reset,
  } = useForm<InviteFormData>({
    resolver: zodResolver(inviteSchema),
    defaultValues: {
      role: "teacher",
      channel: "email",
      gender: "male",
    },
  });

  const selectedRole = watch("role");
  const isTeacher = selectedRole === "teacher";

  const handleNext = () => {
    if (step < totalSteps) {
      if (step === 2 && !isTeacher) {
        setStep(totalSteps);
      } else {
        setStep(step + 1);
      }
    }
  };

  const handleBack = () => {
    if (step > 1) {
      if (step === totalSteps && !isTeacher) {
        setStep(2);
      } else {
        setStep(step - 1);
      }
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
          <DialogTitle>Invite New User</DialogTitle>
          <DialogDescription>
            Step {step} of {isTeacher ? totalSteps : totalSteps - 1}:{" "}
            {step === 1 && "Basic Information"}
            {step === 2 && "Employment Details"}
            {step === 3 && "Teaching Information"}
          </DialogDescription>
        </DialogHeader>

        {/* Progress Indicator */}
        <Box sx={{ display: 'flex', gap: 1, mb: 3 }}>
          {[1, 2, !isTeacher ? null : 3].filter(Boolean).map((s) => (
            <Box
              key={s}
              sx={{ flex: 1, height: 8, borderRadius: '9999px', bgcolor: step >= s! ? 'primary.main' : 'action.disabledBackground' }}
            />
          ))}
        </Box>

        <form onSubmit={handleSubmit(onSubmit)}>
          {step === 1 && (
            <InviteStepBasicInfo register={register} errors={errors} watch={watch} setValue={setValue} />
          )}
          {step === 2 && (
            <InviteStepEmployment register={register} errors={errors} watch={watch} setValue={setValue} departments={departments} />
          )}
          {step === 3 && isTeacher && (
            <InviteStepTeaching register={register} watch={watch} setValue={setValue} departments={departments} classes={classes} />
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

            {step < (isTeacher ? totalSteps : totalSteps - 1) ? (
              <Button type="button" onClick={handleNext}>
                Next
                <ArrowForwardIcon sx={{ height: 16, width: 16, ml: 1 }} />
              </Button>
            ) : (
              <Button type="submit">
                <CheckIcon sx={{ height: 16, width: 16, mr: 1 }} />
                Add to Invite List
              </Button>
            )}
          </Box>
        </form>
      </DialogContent>
    </Dialog>
  );
}
