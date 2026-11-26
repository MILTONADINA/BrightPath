import CircularProgress from "@mui/material/CircularProgress";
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
import { Box } from "@mui/material";
import { InstitutionLevelSelect } from "@/components/institution/InstitutionLevelSelect";
import type { InstitutionLevel } from "@/lib/constants/institution-levels";

interface FormData {
  schoolName: string;
  currency: string;
  schoolType: string;
  institutionLevel: InstitutionLevel | "";
  firstName: string;
  lastName: string;
}

interface SetupWizardSchoolFormProps {
  formData: FormData;
  setFormData: React.Dispatch<React.SetStateAction<FormData>>;
  isGroup: boolean;
  isLoading: boolean;
  onBack: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function SetupWizardSchoolForm({
  formData,
  setFormData,
  isGroup,
  isLoading,
  onBack,
  onSubmit,
}: SetupWizardSchoolFormProps) {
  return (
    <Box component="form" onSubmit={onSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
        <div>
          <Label htmlFor="firstName">First Name</Label>
          <Input
            id="firstName"
            value={formData.firstName}
            onChange={(e) =>
              setFormData({ ...formData, firstName: e.target.value })
            }
            required
          />
        </div>
        <div>
          <Label htmlFor="lastName">Last Name</Label>
          <Input
            id="lastName"
            value={formData.lastName}
            onChange={(e) =>
              setFormData({ ...formData, lastName: e.target.value })
            }
            required
          />
        </div>
      </Box>
      {!isGroup && (
        <>
          <div>
            <Label htmlFor="schoolName">School Name</Label>
            <Input
              id="schoolName"
              value={formData.schoolName}
              onChange={(e) =>
                setFormData({ ...formData, schoolName: e.target.value })
              }
              required
            />
          </div>
          <div>
            <Label htmlFor="schoolType">School Type</Label>
            <Select
              value={formData.schoolType}
              onValueChange={(value) =>
                setFormData({ ...formData, schoolType: value })
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent sx={{ bgcolor: 'background.default', zIndex: 50 }}>
                <SelectItem value="kindergarten">Kindergarten</SelectItem>
                <SelectItem value="preschool">Preschool</SelectItem>
                <SelectItem value="primary">Primary School</SelectItem>
                <SelectItem value="middle">Middle School</SelectItem>
                <SelectItem value="secondary">Secondary School / High School</SelectItem>
                <SelectItem value="college">College</SelectItem>
                <SelectItem value="university">University</SelectItem>
                <SelectItem value="vocational">Vocational / Technical School</SelectItem>
                <SelectItem value="postgraduate">Postgraduate Institution</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </>
      )}
      {/* Setup always creates one school leaf; its level is required. */}
      <InstitutionLevelSelect
        id="institutionLevel"
        value={formData.institutionLevel}
        onChange={(institutionLevel) => setFormData({ ...formData, institutionLevel })}
      />
      <Box sx={{ display: 'flex', gap: 2 }}>
        <Button
          type="button"
          variant="outline"
          onClick={onBack}
        >
          Back
        </Button>
        <Button type="submit" disabled={isLoading || formData.institutionLevel === ""} sx={{ flex: 1 }}>
          {isLoading ? (
            <>
              <CircularProgress size={16} sx={{ mr: 1 }} />
              Setting up...
            </>
          ) : (
            "Complete Setup"
          )}
        </Button>
      </Box>
    </Box>
  );
}
