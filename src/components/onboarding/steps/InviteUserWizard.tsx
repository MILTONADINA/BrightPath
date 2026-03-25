import { useState } from "react";
import Box from "@mui/material/Box";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import CalendarMonthIcon from "@mui/icons-material/CalendarMonth";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { format } from "date-fns";
import { USER_ROLES } from "@/lib/constants/roles";

// Complete invite data matching bulk import CSV structure
const inviteSchema = z.object({
  // Basic Info
  full_name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Invalid email address"),
  phone: z.string().optional(),
  date_of_birth: z.date().optional(),
  gender: z.enum(["male", "female", "other"]).optional(),
  
  // Employment Info
  employee_number: z.string().optional(),
  hire_date: z.date().optional(),
  role: z.string().min(1, "Role is required"),
  department: z.string().optional(),
  
  // Teaching Info (conditional)
  specialization: z.string().optional(),
  qualification: z.string().optional(),
  subjects_taught: z.string().optional(),
  class_teacher_for: z.string().optional(),
  hod_for: z.string().optional(),
  
  // Communication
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
  const selectedDob = watch("date_of_birth");
  const selectedHireDate = watch("hire_date");
  const isTeacher = selectedRole === "teacher";

  const handleNext = () => {
    if (step < totalSteps) {
      // Skip teaching step if not a teacher
      if (step === 2 && !isTeacher) {
        setStep(totalSteps);
      } else {
        setStep(step + 1);
      }
    }
  };

  const handleBack = () => {
    if (step > 1) {
      // Skip teaching step when going back if not a teacher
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
          {/* Step 1: Basic Information */}
          {step === 1 && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="full_name">
                  Full Name <Box component="span" sx={{ color: 'error.main' }}>*</Box>
                </Label>
                <Input
                  id="full_name"
                  {...register("full_name")}
                  placeholder="John Doe"
                />
                {errors.full_name && (
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.full_name.message}</Box>
                )}
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="email">
                  Email <Box component="span" sx={{ color: 'error.main' }}>*</Box>
                </Label>
                <Input
                  id="email"
                  type="email"
                  {...register("email")}
                  placeholder="john.doe@school.com"
                />
                {errors.email && (
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.email.message}</Box>
                )}
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="phone">Phone</Label>
                <Input
                  id="phone"
                  {...register("phone")}
                  placeholder="+254712345678"
                />
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Date of Birth</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      sx={{ width: '100%', justifyContent: 'flex-start', textAlign: 'left', fontWeight: 400, color: !selectedDob ? 'text.secondary' : 'text.primary' }}
                    >
                      <CalendarMonthIcon sx={{ mr: 1, height: 16, width: 16 }} />
                      {selectedDob ? format(selectedDob, "PPP") : "Pick a date"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent sx={{ width: 'auto', p: 0 }}>
                    <Calendar
                      mode="single"
                      selected={selectedDob}
                      onSelect={(date) => setValue("date_of_birth", date)}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Gender</Label>
                <Select
                  value={watch("gender")}
                  onValueChange={(value) =>
                    setValue("gender", value as "male" | "female" | "other")
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="male">Male</SelectItem>
                    <SelectItem value="female">Female</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </Box>
            </Box>
          )}

          {/* Step 2: Employment Details */}
          {step === 2 && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="employee_number">Employee Number</Label>
                <Input
                  id="employee_number"
                  {...register("employee_number")}
                  placeholder="EMP001"
                />
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Hire Date</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      sx={{ width: '100%', justifyContent: 'flex-start', textAlign: 'left', fontWeight: 400, color: !selectedHireDate ? 'text.secondary' : 'text.primary' }}
                    >
                      <CalendarMonthIcon sx={{ mr: 1, height: 16, width: 16 }} />
                      {selectedHireDate ? format(selectedHireDate, "PPP") : "Pick a date"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent sx={{ width: 'auto', p: 0 }}>
                    <Calendar
                      mode="single"
                      selected={selectedHireDate}
                      onSelect={(date) => setValue("hire_date", date)}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="role">
                  Role <Box component="span" sx={{ color: 'error.main' }}>*</Box>
                </Label>
                <Select
                  value={selectedRole}
                  onValueChange={(value) => setValue("role", value)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {USER_ROLES.filter((r) => r.value !== "student" && r.value !== "parent").map(
                      (role) => (
                        <SelectItem key={role.value} value={role.value}>
                          {role.label}
                        </SelectItem>
                      )
                    )}
                  </SelectContent>
                </Select>
                {errors.role && (
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.role.message}</Box>
                )}
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Department</Label>
                <Select
                  value={watch("department")}
                  onValueChange={(value) => setValue("department", value)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select department" />
                  </SelectTrigger>
                  <SelectContent>
                    {departments.map((dept) => (
                      <SelectItem key={dept.id} value={dept.name}>
                        {dept.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Communication Channel</Label>
                <Select
                  value={watch("channel")}
                  onValueChange={(value) =>
                    setValue("channel", value as "email" | "sms" | "whatsapp")
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="email">Email</SelectItem>
                    <SelectItem value="sms">SMS</SelectItem>
                    <SelectItem value="whatsapp">WhatsApp</SelectItem>
                  </SelectContent>
                </Select>
              </Box>
            </Box>
          )}

          {/* Step 3: Teaching Information (conditional) */}
          {step === 3 && isTeacher && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="specialization">Specialization</Label>
                <Input
                  id="specialization"
                  {...register("specialization")}
                  placeholder="Mathematics Education"
                />
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="qualification">Qualification</Label>
                <Input
                  id="qualification"
                  {...register("qualification")}
                  placeholder="Bachelor of Education"
                />
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="subjects_taught">Subjects Taught</Label>
                <Input
                  id="subjects_taught"
                  {...register("subjects_taught")}
                  placeholder="Mathematics, Physics (comma-separated)"
                />
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                  Enter subjects separated by commas
                </Box>
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Class Teacher For</Label>
                <Select
                  value={watch("class_teacher_for")}
                  onValueChange={(value) => setValue("class_teacher_for", value)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select class (optional)" />
                  </SelectTrigger>
                  <SelectContent>
                    {classes.map((cls) => (
                      <SelectItem key={cls.id} value={cls.name}>
                        {cls.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>HOD For Department</Label>
                <Select
                  value={watch("hod_for")}
                  onValueChange={(value) => setValue("hod_for", value)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select department (optional)" />
                  </SelectTrigger>
                  <SelectContent>
                    {departments.map((dept) => (
                      <SelectItem key={dept.id} value={dept.name}>
                        {dept.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Box>
            </Box>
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
