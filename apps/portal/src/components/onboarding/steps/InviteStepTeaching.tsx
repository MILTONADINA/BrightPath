import Box from "@mui/material/Box";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { UseFormRegister, UseFormWatch, UseFormSetValue } from "react-hook-form";
import type { InviteFormData } from "./InviteUserWizard";

interface InviteStepTeachingProps {
  register: UseFormRegister<InviteFormData>;
  watch: UseFormWatch<InviteFormData>;
  setValue: UseFormSetValue<InviteFormData>;
  departments: Array<{ id: string; name: string }>;
  classes: Array<{ id: string; name: string }>;
}

export function InviteStepTeaching({ register, watch, setValue, departments, classes }: InviteStepTeachingProps) {
  return (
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
  );
}
