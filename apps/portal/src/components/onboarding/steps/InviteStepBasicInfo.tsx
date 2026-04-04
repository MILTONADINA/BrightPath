import Box from "@mui/material/Box";
import CalendarMonthIcon from "@mui/icons-material/CalendarMonth";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { format } from "date-fns";
import type { UseFormRegister, FieldErrors, UseFormWatch, UseFormSetValue } from "react-hook-form";
import type { InviteFormData } from "./InviteUserWizard";

interface InviteStepBasicInfoProps {
  register: UseFormRegister<InviteFormData>;
  errors: FieldErrors<InviteFormData>;
  watch: UseFormWatch<InviteFormData>;
  setValue: UseFormSetValue<InviteFormData>;
}

export function InviteStepBasicInfo({ register, errors, watch, setValue }: InviteStepBasicInfoProps) {
  const selectedDob = watch("date_of_birth");

  return (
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
  );
}
