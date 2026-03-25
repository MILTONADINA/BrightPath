import Box from "@mui/material/Box";
import { useForm } from "react-hook-form";
import WarningIcon from "@mui/icons-material/Warning";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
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
  FormDescription,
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
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/useToast";
import { useClassSections, useAcademicYears } from "@/hooks/useAcademicData";
import { useAuth } from "@/contexts/AuthContext";
import { useQuotaCheck, QUOTA_KEYS } from "@/hooks/useQuotaCheck";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useCreateStudent } from "@/hooks/useStudents";

const formSchema = z.object({
  full_name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Invalid email address").optional().or(z.literal("")),
  phone: z
    .string()
    .min(10, "Phone must be at least 10 digits")
    .optional()
    .or(z.literal("")),
  date_of_birth: z.string().min(1, "Date of birth is required"),
  gender: z.enum(["male", "female", "other"]),
  admission_number: z.string().min(1, "Admission number is required"),
  admission_date: z.string().min(1, "Admission date is required"),
  guardian_name: z
    .string()
    .min(2, "Guardian name is required")
    .optional()
    .or(z.literal("")),
  guardian_phone: z
    .string()
    .min(10, "Guardian phone is required")
    .optional()
    .or(z.literal("")),
  guardian_email: z
    .string()
    .email("Invalid guardian email")
    .optional()
    .or(z.literal("")),
  guardian_relationship: z
    .enum(
      [
        "Father",
        "Mother",
        "Guardian",
        "Uncle",
        "Aunt",
        "Grandfather",
        "Grandmother",
        "Sibling",
        "Other",
      ],
      {
        errorMap: () => ({ message: "Please select a valid relationship" }),
      }
    )
    .optional(),
  medical_info: z.string().optional(),
  class_section_id: z.string().optional(),
  academic_year_id: z.string().optional(),
});

type FormValues = z.infer<typeof formSchema>;

interface AddStudentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AddStudentDialog({
  open,
  onOpenChange,
}: AddStudentDialogProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  const { data: classSections } = useClassSections();
  const { data: academicYears } = useAcademicYears();
  const { checkQuota, isChecking } = useQuotaCheck();

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      full_name: "",
      email: "",
      phone: "",
      date_of_birth: "",
      gender: "male",
      admission_number: "",
      admission_date: new Date().toISOString().split("T")[0],
      guardian_name: "",
      guardian_phone: "",
      guardian_email: "",
      guardian_relationship: "Father",
      medical_info: "",
      class_section_id: "",
      academic_year_id: "",
    },
  });

  const { mutate: createStudent, isPending: isCreating } = useCreateStudent();

  const onSubmit = async (values: FormValues) => {
    // Preflight: ensure school context exists
    if (!profile?.school_id) {
      toast({
        title: "Error",
        description: "You must have a school assigned to add students. Contact your administrator.",
        variant: "destructive",
      });
      return;
    }

    // Check quota before allowing student creation
    const quotaStatus = await checkQuota(QUOTA_KEYS.MAX_STUDENTS, 1, {
      showToast: true,
      customMessage:
        "You've reached your student limit. Upgrade your plan to add more students.",
    });

    if (!quotaStatus.allowed) {
      return; // Quota exceeded, don't proceed
    }

    // Split name
    const nameParts = values.full_name.trim().split(' ');
    const firstName = nameParts[0];
    const lastName = nameParts.length > 1 ? nameParts.slice(1).join(' ') : '';

    createStudent({
      first_name: firstName,
      last_name: lastName,
      admission_number: values.admission_number,
      email: values.email,
      phone: values.phone,
      date_of_birth: values.date_of_birth,
      gender: values.gender,
      enrollment_date: values.admission_date,
      guardian_name: values.guardian_name,
      guardian_phone: values.guardian_phone,
      guardian_email: values.guardian_email,
      guardian_relationship: values.guardian_relationship,
      medical_info: values.medical_info,
      class_section_id: values.class_section_id,
      academic_year_id: values.academic_year_id,
      organization_id: profile.school_id,
    }, {
      onSuccess: () => {
        toast({
          title: "Success",
          description: "Student added successfully",
        });
        form.reset();
        onOpenChange(false);
      },
      onError: (error) => {
        // toast handling is already in the hook but we can override or add extra
        // The hook shows error toast. 
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: '2xl', maxHeight: '90vh', overflowY: 'auto' }}>
        <DialogHeader>
          <DialogTitle>Add New Student</DialogTitle>
          <DialogDescription>
            Enter student information and guardian details
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <Box component="form" onSubmit={form.handleSubmit(onSubmit)} sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box component="h3" sx={{ fontWeight: 500 }}>Student Information</Box>

              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
                <FormField
                  control={form.control}
                  name="full_name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Full Name</FormLabel>
                      <FormControl>
                        <Input placeholder="John Doe" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="admission_number"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Admission Number</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="e.g., ADM2025001, STU-001"
                          {...field}
                        />
                      </FormControl>
                      <FormDescription>
                        Unique identifier for the student
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </Box>

              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email (Optional)</FormLabel>
                      <FormControl>
                        <Input
                          type="email"
                          placeholder="student@school.com"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Phone (Optional)</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="+254712345678 or 0712345678"
                          {...field}
                        />
                      </FormControl>
                      <FormDescription>
                        Include country code if international
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </Box>

              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 2 }}>
                <FormField
                  control={form.control}
                  name="date_of_birth"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Date of Birth</FormLabel>
                      <FormControl>
                        <Input type="date" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="gender"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Gender</FormLabel>
                      <Select
                        onValueChange={field.onChange}
                        defaultValue={field.value}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="male">Male</SelectItem>
                          <SelectItem value="female">Female</SelectItem>
                          <SelectItem value="other">Other</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="admission_date"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Admission Date</FormLabel>
                      <FormControl>
                        <Input type="date" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </Box>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box component="h3" sx={{ fontWeight: 500 }}>Guardian Information</Box>

              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
                <FormField
                  control={form.control}
                  name="guardian_name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Guardian Name</FormLabel>
                      <FormControl>
                        <Input placeholder="Jane Doe" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="guardian_relationship"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Relationship</FormLabel>
                      <Select
                        onValueChange={field.onChange}
                        defaultValue={field.value}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select relationship" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="Father">Father</SelectItem>
                          <SelectItem value="Mother">Mother</SelectItem>
                          <SelectItem value="Guardian">Guardian</SelectItem>
                          <SelectItem value="Uncle">Uncle</SelectItem>
                          <SelectItem value="Aunt">Aunt</SelectItem>
                          <SelectItem value="Grandfather">
                            Grandfather
                          </SelectItem>
                          <SelectItem value="Grandmother">
                            Grandmother
                          </SelectItem>
                          <SelectItem value="Sibling">Sibling</SelectItem>
                          <SelectItem value="Other">Other</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormDescription>
                        Guardian's relationship to student
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </Box>

              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
                <FormField
                  control={form.control}
                  name="guardian_email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Guardian Email</FormLabel>
                      <FormControl>
                        <Input
                          type="email"
                          placeholder="parent@example.com"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="guardian_phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Guardian Phone</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="+254712345678 or 0712345678"
                          {...field}
                        />
                      </FormControl>
                      <FormDescription>
                        Primary contact number for guardian
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </Box>
            </Box>

            <FormField
              control={form.control}
              name="medical_info"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Medical Information (Optional)</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Any allergies, medical conditions, or special needs..."
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box component="h3" sx={{ fontWeight: 500 }}>Class Enrollment (Optional)</Box>

              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
                <FormField
                  control={form.control}
                  name="academic_year_id"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Academic Year</FormLabel>
                      <Select
                        onValueChange={field.onChange}
                        value={field.value}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select academic year (optional)" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {academicYears?.map((year) => (
                            <SelectItem key={year.id} value={year.id}>
                              {year.name} {year.is_current && "(Current)"}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormDescription>
                        Select to enroll student in a class
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="class_section_id"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Class Section</FormLabel>
                      <Select
                        onValueChange={field.onChange}
                        value={field.value}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select class (optional)" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {classSections?.map((section) => (
                            <SelectItem key={section.id} value={section.id}>
                              {section.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormDescription>
                        Class to enroll the student into
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </Box>
            </Box>

            <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 2 }}>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isCreating || isChecking}
              >
                {isChecking
                  ? "Checking quota..."
                  : isCreating
                    ? "Adding..."
                    : "Add Student"}
              </Button>
            </Box>
          </Box>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
