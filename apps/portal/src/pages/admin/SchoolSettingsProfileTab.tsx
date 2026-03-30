import Box from "@mui/material/Box";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import type { SchoolProfileForm } from "./hooks/useSchoolSettingsProfile";

interface Props {
  isLoadingSchool: boolean;
  isSaving: boolean;
  isSavingProfile: boolean;
  profileForm: SchoolProfileForm;
  setProfileForm: (form: SchoolProfileForm) => void;
  handleSaveProfile: () => void;
}

export function SchoolSettingsProfileTab({ isLoadingSchool, isSaving, isSavingProfile, profileForm, setProfileForm, handleSaveProfile }: Props) {
  const update = (field: keyof SchoolProfileForm, value: string) => setProfileForm({ ...profileForm, [field]: value });

  return (
    <Card>
      <CardHeader>
        <CardTitle>School Information</CardTitle>
        <CardDescription>Basic details about your institution</CardDescription>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {isLoadingSchool ? (
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 4 }}><LoadingSpinner /></Box>
        ) : (
          <>
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(2, 1fr)' } }}>
              {([['name', 'School Name *', 'Enter school name', 'text', true], ['type', 'School Type', 'e.g., Secondary', 'text', false], ['region', 'Region', 'e.g., Nairobi', 'text', false], ['address', 'Physical Address', 'Street address', 'text', false], ['phone', 'Main Phone', '+254...', 'tel', false], ['email', 'Official Email', 'info@school.com', 'email', false], ['code', 'School Code', 'e.g., SCH-001', 'text', false], ['website', 'Website', 'https://www.school.com', 'url', false]] as const).map(([field, label, placeholder, type, required]) => (
                <Box key={field} sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor={`school-${field}`}>{label}</Label>
                  <Input id={`school-${field}`} type={type} value={profileForm[field]} onChange={(e) => update(field, e.target.value)} placeholder={placeholder} required={required} />
                </Box>
              ))}
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, gridColumn: { md: 'span 2' } }}>
                <Label htmlFor="motto">School Motto</Label>
                <Textarea id="motto" value={profileForm.motto} onChange={(e) => update('motto', e.target.value)} placeholder="Enter school motto" rows={2} />
              </Box>
            </Box>
            <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}><p>* Required field</p></Box>
            <Button onClick={handleSaveProfile} disabled={isSaving || isSavingProfile}>{isSaving || isSavingProfile ? "Saving..." : "Save Changes"}</Button>
          </>
        )}
      </CardContent>
    </Card>
  );
}
