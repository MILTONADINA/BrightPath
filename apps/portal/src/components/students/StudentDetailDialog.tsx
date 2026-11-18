import Box from "@mui/material/Box";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import MailIcon from "@mui/icons-material/Mail";
import PeopleIcon from "@mui/icons-material/People";
import PersonIcon from "@mui/icons-material/Person";
import PhoneIcon from "@mui/icons-material/Phone";
import PlaceIcon from "@mui/icons-material/Place";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { StudentWithFullProfile } from "@/types/database";

interface StudentDetailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  student: StudentWithFullProfile | null;
}

export function StudentDetailDialog({
  open,
  onOpenChange,
  student,
}: StudentDetailDialogProps) {
  if (!student) return null;

  const initials = student.profile?.full_name
    ?.split(" ")
    .map((n: string) => n[0])
    .join("")
    .toUpperCase();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: '4xl', maxHeight: '90vh', overflowY: 'auto' }}>
        <DialogHeader>
          <DialogTitle>Student Details</DialogTitle>
          <DialogDescription>
            Complete information for {student.profile?.full_name}
          </DialogDescription>
        </DialogHeader>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          {/* Header Card */}
          <Card>
            <CardContent sx={{ pt: 3 }}>
              <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 2 }}>
                <Avatar sx={{ height: 80, width: 80 }}>
                  <AvatarImage src={student.profile?.avatar_url || undefined} />
                  <AvatarFallback sx={{ fontSize: '1.5rem' }}>{initials}</AvatarFallback>
                </Avatar>
                <Box sx={{ flex: 1 }}>
                  <Box component="h2" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                    {student.profile?.full_name}
                  </Box>
                  <Box component="p" sx={{ color: 'text.secondary' }}>
                    {student.admission_number}
                  </Box>
                  <Badge sx={{ mt: 1 }} variant={student.current_status === "active" ? "default" : "secondary"}>
                    {student.current_status}
                  </Badge>
                </Box>
              </Box>
            </CardContent>
          </Card>

          <Tabs defaultValue="personal" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <TabsList sx={{ display: 'grid', width: '100%', gridTemplateColumns: 'repeat(4, 1fr)' }}>
              <TabsTrigger value="personal">Personal</TabsTrigger>
              <TabsTrigger value="academic">Academic</TabsTrigger>
              <TabsTrigger value="guardian">Guardian</TabsTrigger>
              <TabsTrigger value="medical">Medical</TabsTrigger>
            </TabsList>

            <TabsContent value="personal">
              <Card>
                <CardHeader>
                  <CardTitle>Personal Information</CardTitle>
                </CardHeader>
                <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <MailIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                      <Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Email</Box>
                        <Box component="p" sx={{ fontWeight: 500 }}>{student.profile?.email}</Box>
                      </Box>
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <PhoneIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                      <Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Phone</Box>
                        <Box component="p" sx={{ fontWeight: 500 }}>{student.profile?.phone || "N/A"}</Box>
                      </Box>
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <CalendarTodayIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                      <Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Date of Birth</Box>
                        <Box component="p" sx={{ fontWeight: 500 }}>{student.profile?.date_of_birth || "N/A"}</Box>
                      </Box>
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <PersonIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                      <Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Gender</Box>
                        <Box component="p" sx={{ fontWeight: 500 }}>{student.profile?.gender || "N/A"}</Box>
                      </Box>
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, gridColumn: 'span 2 / span 2' }}>
                      <PlaceIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                      <Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Address</Box>
                        <Box component="p" sx={{ fontWeight: 500 }}>{student.profile?.address || "N/A"}</Box>
                      </Box>
                    </Box>
                  </Box>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="academic">
              <Card>
                <CardHeader>
                  <CardTitle>Academic Information</CardTitle>
                </CardHeader>
                <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <Box>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Current Class</Box>
                    <Box component="p" sx={{ fontWeight: 500, fontSize: '1.125rem' }}>
                      {student.enrollments?.[0]?.classes?.name || "Not Enrolled"}
                    </Box>
                  </Box>
                  <Box>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Admission Date</Box>
                    <Box component="p" sx={{ fontWeight: 500 }}>
                      {student.admission_date || "N/A"}
                    </Box>
                  </Box>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="guardian">
              <Card>
                <CardHeader>
                  <CardTitle>Guardian Information</CardTitle>
                </CardHeader>
                <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <PeopleIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                      <Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Name</Box>
                        <Box component="p" sx={{ fontWeight: 500 }}>{student.guardian_name || "N/A"}</Box>
                      </Box>
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <PhoneIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                      <Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Phone</Box>
                        <Box component="p" sx={{ fontWeight: 500 }}>{student.guardian_phone || "N/A"}</Box>
                      </Box>
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <MailIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                      <Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Email</Box>
                        <Box component="p" sx={{ fontWeight: 500 }}>{student.guardian_email || "N/A"}</Box>
                      </Box>
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <PersonIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                      <Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Relationship</Box>
                        <Box component="p" sx={{ fontWeight: 500 }}>{student.guardian_relationship || "N/A"}</Box>
                      </Box>
                    </Box>
                  </Box>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="medical">
              <Card>
                <CardHeader>
                  <CardTitle>Medical Information</CardTitle>
                </CardHeader>
                <CardContent>
                  <Box component="p" sx={{ fontSize: '0.875rem' }}>
                    {student.medical_info || "No medical information on file"}
                  </Box>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </Box>
      </DialogContent>
    </Dialog>
  );
}