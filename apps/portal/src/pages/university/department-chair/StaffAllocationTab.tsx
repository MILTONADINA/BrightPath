/**
 * Staff Allocation Tab
 * Assigns lecturers to course sections for the department chair dashboard
 */

import { useState } from "react";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import PeopleIcon from "@mui/icons-material/People";
import PersonAddIcon from "@mui/icons-material/PersonAdd";
import type { Course, StaffMember } from "@/hooks/useUniversity";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import Box from "@mui/material/Box";

interface SectionOption {
  id: string;
  label: string;
}

interface StaffAllocationTabProps {
  staffMembers: StaffMember[] | undefined;
  courses: Course[] | undefined;
  isAssigning?: boolean;
  onAssign: (sectionId: string, instructorId: string) => void;
}

function buildSectionOptions(courses: Course[] | undefined): SectionOption[] {
  return (courses ?? []).flatMap((course) =>
    (course.course_sections ?? []).map((section) => ({
      id: section.id,
      label: `${course.code ?? course.name} • Section ${section.section_number ?? "—"}`,
    })),
  );
}

export function StaffAllocationTab({
  staffMembers,
  courses,
  isAssigning,
  onAssign,
}: StaffAllocationTabProps) {
  // Track the section selected for each staff member individually.
  const [selectedSection, setSelectedSection] = useState<Record<string, string>>({});
  const sectionOptions = buildSectionOptions(courses);

  return (
    <Card>
      <CardHeader>
        <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <PeopleIcon sx={{ height: 20, width: 20 }} />
          Staff Allocation
        </CardTitle>
        <CardDescription>Assign lecturers to course sections</CardDescription>
      </CardHeader>
      <CardContent>
        {staffMembers && staffMembers.length > 0 ? (
          <Box sx={{ gridTemplateColumns: { lg: 'repeat(3, 1fr)' }, display: 'grid', gap: 2 }}>
            {staffMembers.map((staff) => (
              <Box key={staff.id} sx={{ border: 1, borderColor: 'divider', borderRadius: '8px', p: 2 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                  <Box sx={{ height: '40px', width: '40px', borderRadius: '9999px', bgcolor: 'action.hover', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <PeopleIcon sx={{ height: 20, width: 20 }} />
                  </Box>
                  <div>
                    <Box component="p" sx={{ fontWeight: 500 }}>{staff.users?.email?.split("@")[0] || "Staff Member"}</Box>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{staff.users?.email}</Box>
                  </div>
                </Box>
                <Box sx={{ mt: 1.5, display: 'flex', alignItems: 'center', gap: 1 }}>
                  <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
                  <Box component="span" sx={{ fontSize: '0.875rem' }}>Available for assignment</Box>
                </Box>
                <Box sx={{ mt: 1.5, display: 'flex', gap: 1 }}>
                  <Select
                    value={selectedSection[staff.id] ?? ""}
                    onValueChange={(value: string) =>
                      setSelectedSection((prev) => ({ ...prev, [staff.id]: value }))
                    }
                  >
                    <SelectTrigger sx={{ flex: 1 }} aria-label={`Section for ${staff.users?.email ?? staff.id}`}>
                      <SelectValue placeholder="Select section" />
                    </SelectTrigger>
                    <SelectContent>
                      {sectionOptions.length > 0 ? (
                        sectionOptions.map((option) => (
                          <SelectItem key={option.id} value={option.id}>
                            {option.label}
                          </SelectItem>
                        ))
                      ) : (
                        <SelectItem value="none" disabled>
                          No sections available
                        </SelectItem>
                      )}
                    </SelectContent>
                  </Select>
                  <Button
                    size="sm"
                    disabled={!selectedSection[staff.id] || isAssigning}
                    onClick={() => {
                      const sectionId = selectedSection[staff.id];
                      if (sectionId) {
                        onAssign(sectionId, staff.user_id ?? staff.id);
                      }
                    }}
                  >
                    <PersonAddIcon sx={{ mr: 1, height: 16, width: 16 }} />
                    Assign
                  </Button>
                </Box>
              </Box>
            ))}
          </Box>
        ) : (
          <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
            <PeopleIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
            <p>No staff members in department</p>
            <Button variant="link" sx={{ mt: 1 }}>
              <PersonAddIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Add Staff Member
            </Button>
          </Box>
        )}
      </CardContent>
    </Card>
  );
}
