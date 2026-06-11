import { useState } from "react";
import { onActivate } from "@/lib/a11y/activate";
import CloseIcon from "@mui/icons-material/Close";
import SearchIcon from "@mui/icons-material/Search";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Box } from "@mui/material";

interface TeachingAssignmentSectionProps {
  availableCourses: unknown[] | undefined;
  availableClasses: unknown[] | undefined;
  selectedCourses: string[];
  setSelectedCourses: React.Dispatch<React.SetStateAction<string[]>>;
  selectedClasses: string[];
  setSelectedClasses: React.Dispatch<React.SetStateAction<string[]>>;
}

export function StaffTeachingAssignmentSection({
  availableCourses,
  availableClasses,
  selectedCourses,
  setSelectedCourses,
  selectedClasses,
  setSelectedClasses,
}: TeachingAssignmentSectionProps) {
  const [courseSearch, setCourseSearch] = useState("");
  const [classSearch, setClassSearch] = useState("");

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600 }}>Teaching Assignment (Optional)</Box>
      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
        Assign subjects and classes to this teacher. You can also do this later via the Timetable.
      </Box>

      {/* Courses */}
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label>Subjects/Courses</Label>
        <Box sx={{ position: 'relative' }}>
          <SearchIcon sx={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', height: 16, width: 16, color: 'text.secondary' }} />
          <Input
            placeholder="Search subjects..."
            value={courseSearch}
            onChange={(e) => setCourseSearch(e.target.value)}
            sx={{ pl: 5 }}
          />
        </Box>

        {selectedCourses.length > 0 && (
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, p: 1, border: 1, borderColor: 'divider', borderRadius: 1 }}>
            {selectedCourses.map((courseId) => {
              const course = availableCourses?.find((c: unknown) => (c as { id: string }).id === courseId);
              return (
                <Badge key={courseId} variant="secondary" sx={{ gap: 0.5 }}>
                  {(course as { name: string })?.name} ({(course as { code: string })?.code})
                  <CloseIcon
                    sx={{ height: 12, width: 12, cursor: 'pointer' }}
                    onClick={() => setSelectedCourses(prev => prev.filter(id => id !== courseId))}
                  />
                </Badge>
              );
            })}
          </Box>
        )}

        {courseSearch && (
          <ScrollArea sx={{ height: 192, border: 1, borderColor: 'divider', borderRadius: 1 }}>
            <Box sx={{ p: 1, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
              {availableCourses
                ?.filter((course: unknown) =>
                  (course as { name: string }).name.toLowerCase().includes(courseSearch.toLowerCase()) ||
                  (course as { code: string }).code.toLowerCase().includes(courseSearch.toLowerCase())
                )
                .map((course: unknown) => (
                  <Box
                    key={(course as { id: string }).id}
                    sx={{ p: 1, borderRadius: 1, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between', '&:hover': { bgcolor: 'action.selected' } }}
                    onClick={() => {
                      if (!selectedCourses.includes((course as { id: string }).id)) {
                        setSelectedCourses(prev => [...prev, (course as { id: string }).id]);
                      }
                      setCourseSearch("");
                    }} role="button" tabIndex={0} onKeyDown={onActivate(() => { {
                      if (!selectedCourses.includes((course as { id: string }).id)) {
                        setSelectedCourses(prev => [...prev, (course as { id: string }).id]);
                      }
                      setCourseSearch("");
                    } })}>
                    <div>
                      <Box component="p" sx={{ fontWeight: 500 }}>{(course as { name: string }).name}</Box>
                      <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                        {(course as { code: string }).code} • {(course as { programs?: { name: string } }).programs?.name} • {(course as { departments?: { name: string } }).departments?.name}
                      </Box>
                    </div>
                  </Box>
                ))}
            </Box>
          </ScrollArea>
        )}
      </Box>

      {/* Classes */}
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label>Classes</Label>
        <Box sx={{ position: 'relative' }}>
          <SearchIcon sx={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', height: 16, width: 16, color: 'text.secondary' }} />
          <Input
            placeholder="Search classes..."
            value={classSearch}
            onChange={(e) => setClassSearch(e.target.value)}
            sx={{ pl: 5 }}
          />
        </Box>

        {selectedClasses.length > 0 && (
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, p: 1, border: 1, borderColor: 'divider', borderRadius: 1 }}>
            {selectedClasses.map((classId) => {
              const classItem = availableClasses?.find((c: unknown) => (c as { id: string }).id === classId);
              return (
                <Badge key={classId} variant="secondary" sx={{ gap: 0.5 }}>
                  {(classItem as { name: string })?.name}
                  <CloseIcon
                    sx={{ height: 12, width: 12, cursor: 'pointer' }}
                    onClick={() => setSelectedClasses(prev => prev.filter(id => id !== classId))}
                  />
                </Badge>
              );
            })}
          </Box>
        )}

        {classSearch && (
          <ScrollArea sx={{ height: 192, border: 1, borderColor: 'divider', borderRadius: 1 }}>
            <Box sx={{ p: 1, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
              {availableClasses
                ?.filter((cls: unknown) =>
                  (cls as { name: string }).name.toLowerCase().includes(classSearch.toLowerCase())
                )
                .map((cls: unknown) => (
                  <Box
                    key={(cls as { id: string }).id}
                    sx={{ p: 1, borderRadius: 1, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between', '&:hover': { bgcolor: 'action.selected' } }}
                    onClick={() => {
                      if (!selectedClasses.includes((cls as { id: string }).id)) {
                        setSelectedClasses(prev => [...prev, (cls as { id: string }).id]);
                      }
                      setClassSearch("");
                    }} role="button" tabIndex={0} onKeyDown={onActivate(() => { {
                      if (!selectedClasses.includes((cls as { id: string }).id)) {
                        setSelectedClasses(prev => [...prev, (cls as { id: string }).id]);
                      }
                      setClassSearch("");
                    } })}>
                    <div>
                      <Box component="p" sx={{ fontWeight: 500 }}>{(cls as { name: string }).name}</Box>
                      <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                        {(cls as { programs?: { name: string } }).programs?.name}
                      </Box>
                    </div>
                  </Box>
                ))}
            </Box>
          </ScrollArea>
        )}
      </Box>
    </Box>
  );
}
