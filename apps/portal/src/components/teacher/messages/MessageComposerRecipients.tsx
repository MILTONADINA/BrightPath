import PeopleIcon from "@mui/icons-material/People";
import PersonIcon from "@mui/icons-material/Person";
import SchoolIcon from "@mui/icons-material/School";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { RecipientType } from "./types";
import { ParentProfile } from "@/lib/api/teacher";
import { Box } from "@mui/material";

interface MessageComposerRecipientsProps {
  recipientType: RecipientType;
  setRecipientType: (v: RecipientType) => void;
  selectedClassId: string;
  setSelectedClassId: (v: string) => void;
  selectedRecipients: string[];
  setSelectedRecipients: (v: string[]) => void;
  teacherCourses: Array<{ class_id: string; class_name: string; subject_name: string }>;
  classParents: ParentProfile[];
  allParents: ParentProfile[];
}

export function MessageComposerRecipients({
  recipientType, setRecipientType,
  selectedClassId, setSelectedClassId,
  selectedRecipients, setSelectedRecipients,
  teacherCourses, classParents, allParents,
}: MessageComposerRecipientsProps) {
  return (
    <>
      {/* Recipient Type */}
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label>Recipients</Label>
        <Select
          value={recipientType}
          onValueChange={(v) => setRecipientType(v as RecipientType)}
        >
          <SelectTrigger sx={{ minHeight: '44px' }}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all_parents">
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <PeopleIcon sx={{ height: 16, width: 16 }} />
                All Parents
              </Box>
            </SelectItem>
            <SelectItem value="class">
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <SchoolIcon sx={{ height: 16, width: 16 }} />
                Specific Class
              </Box>
            </SelectItem>
            <SelectItem value="individual">
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <PersonIcon sx={{ height: 16, width: 16 }} />
                Individual
              </Box>
            </SelectItem>
          </SelectContent>
        </Select>
      </Box>

      {/* Class Selector */}
      {recipientType === "class" && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label>Select Class</Label>
          <Select value={selectedClassId} onValueChange={setSelectedClassId}>
            <SelectTrigger sx={{ minHeight: '44px' }}>
              <SelectValue placeholder="Select a class" />
            </SelectTrigger>
            <SelectContent>
              {teacherCourses?.map((course) => (
                <SelectItem key={course.class_id} value={course.class_id}>
                  {course.class_name} - {course.subject_name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {classParents && (
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              {classParents.length} parent(s) will receive this message
            </Box>
          )}
        </Box>
      )}

      {/* Individual Recipients */}
      {recipientType === "individual" && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label>Select Recipients</Label>
          <Box sx={{ maxHeight: '12rem', border: 1, borderColor: 'divider', borderRadius: 1, p: 1.5, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 1 }}>
            {(allParents || []).map((parent) => (
              <Box
                key={parent.id}
                sx={{ display: 'flex', alignItems: 'center', flexDirection: 'row', gap: 1 }}
              >
                <Checkbox
                  checked={selectedRecipients.includes(parent.id)}
                  onCheckedChange={(checked) => {
                    if (checked) {
                      setSelectedRecipients([...selectedRecipients, parent.id]);
                    } else {
                      setSelectedRecipients(selectedRecipients.filter((id) => id !== parent.id));
                    }
                  }}
                />
                <Label sx={{ fontWeight: 400, cursor: 'pointer' }}>
                  {parent.full_name} {parent.email && `(${parent.email})`}
                </Label>
              </Box>
            ))}
          </Box>
        </Box>
      )}
    </>
  );
}
