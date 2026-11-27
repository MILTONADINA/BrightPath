import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ChatIcon from "@mui/icons-material/Chat";
import MailIcon from "@mui/icons-material/Mail";
import PeopleIcon from "@mui/icons-material/People";
import SearchIcon from "@mui/icons-material/Search";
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
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Box } from "@mui/material";
import type {
  CommunicationFormData,
  StudentRecipient,
  ParentRecipient,
  StaffRecipient,
  ClassSection,
  Department,
} from "./hooks/useCommunicationDialog";

// The backend exposes no route that resolves recipients by class or by
// department (only GET /communications/recipients/:type for students|parents|
// staff). Until such an endpoint exists, the two group-add controls are
// honestly disabled with an explanatory tooltip instead of silently doing
// nothing (a 404 that was previously swallowed). Users pick members on the
// Individuals tab.
const GROUP_ADD_UNAVAILABLE_TOOLTIP =
  "Adding a whole class or department isn't available yet — choose recipients on the Individuals tab.";

interface CommunicationRecipientSelectProps {
  formData: CommunicationFormData;
  recipientTab: string;
  setRecipientTab: (tab: string) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  selectedClass: string;
  setSelectedClass: (classId: string) => void;
  selectedDepartment: string;
  setSelectedDepartment: (deptId: string) => void;
  classes: ClassSection[] | undefined;
  departments: Department[] | undefined;
  getTotalRecipients: () => number;
  getFilteredStudents: () => StudentRecipient[];
  getFilteredParents: () => ParentRecipient[];
  getFilteredStaff: () => StaffRecipient[];
  handleRecipientChange: (type: "students" | "parents" | "staff", id: string, checked: boolean) => void;
  handleSelectAll: (type: "students" | "parents" | "staff") => void;
  handleSelectByClass: (classId: string) => void;
  handleSelectByDepartment: (deptId: string) => void;
}

export function CommunicationRecipientSelect({
  formData,
  recipientTab,
  setRecipientTab,
  searchQuery,
  setSearchQuery,
  selectedClass,
  setSelectedClass,
  selectedDepartment,
  setSelectedDepartment,
  classes,
  departments,
  getTotalRecipients,
  getFilteredStudents,
  getFilteredParents,
  getFilteredStaff,
  handleRecipientChange,
  handleSelectAll,
  handleSelectByClass,
  handleSelectByDepartment,
}: CommunicationRecipientSelectProps) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600 }}>Select Recipients</Box>
        <Badge variant="secondary" sx={{ fontSize: '0.875rem' }}>
          {getTotalRecipients()} selected
        </Badge>
      </Box>
      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
        Choose recipients by groups or search for individuals
      </Box>

      <Tabs value={recipientTab} onValueChange={setRecipientTab}>
        <TabsList sx={{ display: 'grid', width: '100%', gridTemplateColumns: 'repeat(2, 1fr)' }}>
          <TabsTrigger value="groups">Groups</TabsTrigger>
          <TabsTrigger value="individuals">Individuals</TabsTrigger>
        </TabsList>

        <TabsContent value="groups" sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            {/* Select All Groups */}
            <Box sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: 2, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              <Label sx={{ fontSize: '1rem', fontWeight: 600 }}>Quick Select</Label>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleSelectAll("students")}
                >
                  <CheckCircleIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                  All Students
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleSelectAll("parents")}
                >
                  <CheckCircleIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                  All Parents
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleSelectAll("staff")}
                >
                  <CheckCircleIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                  All Staff
                </Button>
              </Box>
            </Box>

            {/* By Class */}
            <Box sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: 2, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              <Label sx={{ fontSize: '1rem', fontWeight: 600 }}>By Class</Label>
              <Select value={selectedClass} onValueChange={setSelectedClass}>
                <SelectTrigger sx={{ bgcolor: 'background.default' }}>
                  <SelectValue placeholder="Select a class" />
                </SelectTrigger>
                <SelectContent sx={{ zIndex: 50, bgcolor: 'background.paper' }}>
                  {classes?.map((cls: ClassSection) => (
                    <SelectItem key={cls.id} value={cls.id}>
                      {cls.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {selectedClass && (
                <Box sx={{ display: 'flex', gap: 1 }} title={GROUP_ADD_UNAVAILABLE_TOOLTIP}>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled
                    onClick={() => handleSelectByClass(selectedClass)}
                  >
                    Add Class Students
                  </Button>
                </Box>
              )}
            </Box>

            {/* By Department */}
            <Box sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: 2, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              <Label sx={{ fontSize: '1rem', fontWeight: 600 }}>By Department</Label>
              <Select value={selectedDepartment} onValueChange={setSelectedDepartment}>
                <SelectTrigger sx={{ bgcolor: 'background.default' }}>
                  <SelectValue placeholder="Select a department" />
                </SelectTrigger>
                <SelectContent sx={{ zIndex: 50, bgcolor: 'background.paper' }}>
                  {(departments as Department[] | undefined)?.map((dept) => (
                    <SelectItem key={dept.id} value={dept.id}>
                      {dept.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {selectedDepartment && (
                <Box sx={{ display: 'flex', gap: 1 }} title={GROUP_ADD_UNAVAILABLE_TOOLTIP}>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled
                    onClick={() => handleSelectByDepartment(selectedDepartment)}
                  >
                    Add Department Staff
                  </Button>
                </Box>
              )}
            </Box>
          </Box>
        </TabsContent>

        <TabsContent value="individuals" sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 2 }}>
          {/* Search */}
          <Box sx={{ position: 'relative' }}>
            <SearchIcon sx={{ position: 'absolute', left: 12, top: 12, height: 16, width: 16, color: 'text.secondary' }} />
            <Input
              placeholder="Search by name or identifier..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              sx={{ pl: 4.5 }}
            />
          </Box>

          {/* Students */}
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Label sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <PeopleIcon sx={{ height: 16, width: 16 }} />
                Students ({formData.recipients.students.length} selected)
              </Label>
            </Box>
            <ScrollArea sx={{ height: 160, border: 1, borderColor: 'divider', borderRadius: 2, p: 1 }}>
              {getFilteredStudents().map((student: StudentRecipient) => (
                <Box key={student.id} sx={{ display: 'flex', alignItems: 'center', flexDirection: 'row', gap: 1, py: 1, px: 1, borderRadius: 1, '&:hover': { bgcolor: 'action.selected' } }}>
                  <Checkbox
                    id={`student-${student.recipient_id}`}
                    checked={formData.recipients.students.includes(student.recipient_id || "")}
                    onCheckedChange={(checked) =>
                      handleRecipientChange("students", student.recipient_id || "", checked as boolean)
                    }
                  />
                  <Label htmlFor={`student-${student.recipient_id}`} sx={{ fontSize: '0.875rem', flex: 1, cursor: 'pointer' }}>
                    <div>{student.full_name}</div>
                    <Box sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                      {student.admission_number}
                    </Box>
                  </Label>
                </Box>
              ))}
            </ScrollArea>
          </Box>

          {/* Parents */}
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Label sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <MailIcon sx={{ height: 16, width: 16 }} />
                Parents ({formData.recipients.parents.length} selected)
              </Label>
            </Box>
            <ScrollArea sx={{ height: 160, border: 1, borderColor: 'divider', borderRadius: 2, p: 1 }}>
              {getFilteredParents().map((parent: ParentRecipient) => (
                <Box key={`parent-${parent.recipient_id}`} sx={{ display: 'flex', alignItems: 'center', flexDirection: 'row', gap: 1, py: 1, px: 1, borderRadius: 1, '&:hover': { bgcolor: 'action.selected' } }}>
                  <Checkbox
                    id={`parent-${parent.recipient_id}`}
                  checked={formData.recipients.parents.includes(parent.recipient_id || "")}
                  onCheckedChange={(checked) =>
                    handleRecipientChange("parents", parent.recipient_id || "", checked as boolean)
                    }
                  />
                  <Label htmlFor={`parent-${parent.recipient_id}`} sx={{ fontSize: '0.875rem', flex: 1, cursor: 'pointer' }}>
                    <div>{parent.full_name}</div>
                    <Box sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                      {parent.phone} • {parent.email}
                    </Box>
                  </Label>
                </Box>
              ))}
            </ScrollArea>
          </Box>

          {/* Staff */}
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Label sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <ChatIcon sx={{ height: 16, width: 16 }} />
                Staff ({formData.recipients.staff.length} selected)
              </Label>
            </Box>
            <ScrollArea sx={{ height: 160, border: 1, borderColor: 'divider', borderRadius: 2, p: 1 }}>
              {getFilteredStaff().map((staffMember: StaffRecipient) => (
                <Box key={staffMember.id} sx={{ display: 'flex', alignItems: 'center', flexDirection: 'row', gap: 1, py: 1, px: 1, borderRadius: 1, '&:hover': { bgcolor: 'action.selected' } }}>
                  <Checkbox
                    id={`staff-${staffMember.recipient_id}`}
                    checked={formData.recipients.staff.includes(staffMember.recipient_id || "")}
                    onCheckedChange={(checked) =>
                      handleRecipientChange("staff", staffMember.recipient_id || "", checked as boolean)
                    }
                  />
                  <Label htmlFor={`staff-${staffMember.recipient_id}`} sx={{ fontSize: '0.875rem', flex: 1, cursor: 'pointer' }}>
                    <div>{staffMember.full_name}</div>
                    <Box sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                      {staffMember.staff_number}
                    </Box>
                  </Label>
                </Box>
              ))}
            </ScrollArea>
          </Box>
        </TabsContent>
      </Tabs>
    </Box>
  );
}
