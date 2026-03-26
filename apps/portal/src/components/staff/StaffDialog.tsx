import { useState, useEffect } from "react";
import CloseIcon from "@mui/icons-material/Close";
import SearchIcon from "@mui/icons-material/Search";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useCreateStaff, useUpdateStaff, useDepartments } from "@/hooks/queries/useStaff";
import { useAvailableCourses, useAvailableClasses } from "@/hooks/useTeacherCourses";
import { prodConsole } from "@/lib/production-logger";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { StaffMember } from "@/types/common";
import { Box } from "@mui/material";

interface CreateStaffDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  staff?: StaffMember | null;
}

export function CreateStaffDialog({ open, onOpenChange, staff }: CreateStaffDialogProps) {
  const createMutation = useCreateStaff();
  const updateMutation = useUpdateStaff();
  const { data: departments } = useDepartments();
  const { data: availableCourses } = useAvailableCourses();
  const { data: availableClasses } = useAvailableClasses();

  const [formData, setFormData] = useState({
    // Staff data
    employee_id: "",
    role: "teacher",
    department_id: "",
    hire_date: "",
    salary: "",
    qualifications: "",
    designation: "",
    employee_type: "teaching" as "teaching" | "administrative" | "support",

    // Profile data
    full_name: "",
    email: "",
    phone: "",
    date_of_birth: "",
    address: "",
    emergency_contact_name: "",
    emergency_contact_phone: "",
  });

  const [courseSearch, setCourseSearch] = useState("");
  const [classSearch, setClassSearch] = useState("");
  const [selectedCourses, setSelectedCourses] = useState<string[]>([]);
  const [selectedClasses, setSelectedClasses] = useState<string[]>([]);

  useEffect(() => {
    if (staff) {
      setFormData({
        employee_id: staff.employee_number || "",
        role: "teacher",
        department_id: staff.department_id || "",
        hire_date: staff.hire_date || "",
        salary: "",
        qualifications: staff.qualification || "",
        designation: staff.designation || "",
        employee_type: staff.employee_type || "teaching",
        full_name: staff.profiles?.full_name || "",
        email: staff.profiles?.email || "",
        phone: staff.profiles?.phone || "",
        date_of_birth: "",
        address: "",
        emergency_contact_name: "",
        emergency_contact_phone: "",
      });
    } else {
      setFormData({
        employee_id: "",
        role: "teacher",
        department_id: "",
        hire_date: "",
        salary: "",
        qualifications: "",
        designation: "",
        employee_type: "teaching",
        full_name: "",
        email: "",
        phone: "",
        date_of_birth: "",
        address: "",
        emergency_contact_name: "",
        emergency_contact_phone: "",
      });
    }
  }, [staff, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const staffData = {
      employee_number: formData.employee_id,
      department: formData.department_id || null,
      hire_date: formData.hire_date || null,
      qualification: formData.qualifications || null,
    };

    const profileData = {
      full_name: formData.full_name,
      email: formData.email,
      phone: formData.phone || null,
      date_of_birth: formData.date_of_birth || null,
      address: formData.address || null,
      emergency_contact_name: formData.emergency_contact_name || null,
      emergency_contact_phone: formData.emergency_contact_phone || null,
    };

    try {
      if (staff) {
        await updateMutation.mutateAsync({
          id: staff.id,
          staff: staffData,
          profile: {
            ...profileData,
            phone: profileData.phone || undefined,
          },
        });
      } else {
        await createMutation.mutateAsync({
          full_name: formData.full_name,
          email: formData.email,
          phone: formData.phone || "",
          department_id: formData.department_id && formData.department_id !== "" ? formData.department_id : null,
          hire_date: formData.hire_date || new Date().toISOString().split('T')[0],
          designation: formData.designation || undefined,
        });
      }
      onOpenChange(false);
    } catch (error) {
      prodConsole.error("Failed to save staff:", error);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: '4xl', maxHeight: '90vh', overflowY: 'auto' }}>
        <DialogHeader>
          <DialogTitle>{staff ? "Edit Staff Member" : "Add Staff Member"}</DialogTitle>
          <DialogDescription>
            {staff
              ? "Update staff member information"
              : "Add a new staff member to your school"}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, py: 2 }}>
            {/* Personal Information */}
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600 }}>Personal Information</Box>
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="full_name">Full Name *</Label>
                  <Input
                    id="full_name"
                    value={formData.full_name}
                    onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                    required
                  />
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="email">Email *</Label>
                  <Input
                    id="email"
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    required
                  />
                </Box>
              </Box>
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="phone">Phone</Label>
                  <Input
                    id="phone"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  />
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="date_of_birth">Date of Birth</Label>
                  <Input
                    id="date_of_birth"
                    type="date"
                    value={formData.date_of_birth}
                    onChange={(e) => setFormData({ ...formData, date_of_birth: e.target.value })}
                  />
                </Box>
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="address">Address</Label>
                <Textarea
                  id="address"
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                />
              </Box>
            </Box>

            {/* Employment Information */}
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600 }}>Employment Information</Box>
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="employee_id">Employee ID *</Label>
                  <Input
                    id="employee_id"
                    value={formData.employee_id}
                    onChange={(e) => setFormData({ ...formData, employee_id: e.target.value })}
                    required
                  />
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="role">Role *</Label>
                  <Select
                    value={formData.role}
                    onValueChange={(value) => setFormData({ ...formData, role: value })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="teacher">Teacher</SelectItem>
                      <SelectItem value="admin">Administrator</SelectItem>
                      <SelectItem value="principal">Principal</SelectItem>
                      <SelectItem value="support">Support Staff</SelectItem>
                    </SelectContent>
                  </Select>
                </Box>
              </Box>
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="designation">Designation</Label>
                  <Select
                    value={formData.designation}
                    onValueChange={(value) => setFormData({ ...formData, designation: value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select designation" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="">None</SelectItem>
                      <SelectItem value="class_teacher">Class Teacher</SelectItem>
                      <SelectItem value="subject_teacher">Subject Teacher</SelectItem>
                      <SelectItem value="hod">Head of Department (HOD)</SelectItem>
                      <SelectItem value="senior_master">Senior Master</SelectItem>
                      <SelectItem value="senior_mistress">Senior Mistress</SelectItem>
                      <SelectItem value="dos">Director of Studies (DOS)</SelectItem>
                      <SelectItem value="deputy_principal">Deputy Principal</SelectItem>
                      <SelectItem value="form_master">Form Master</SelectItem>
                      <SelectItem value="games_master">Games Master</SelectItem>
                      <SelectItem value="guidance_counselor">Guidance Counselor</SelectItem>
                      <SelectItem value="librarian">Librarian</SelectItem>
                      <SelectItem value="bursar">Bursar</SelectItem>
                      <SelectItem value="registrar">Registrar</SelectItem>
                      <SelectItem value="secretary">Secretary</SelectItem>
                      <SelectItem value="security">Security Officer</SelectItem>
                      <SelectItem value="nurse">School Nurse</SelectItem>
                      <SelectItem value="clerk">Clerk</SelectItem>
                      <SelectItem value="driver">Driver</SelectItem>
                      <SelectItem value="cleaner">Cleaner</SelectItem>
                    </SelectContent>
                  </Select>
                  <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                    Staff position within the school hierarchy
                  </Box>
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="employee_type">Employee Type</Label>
                  <Select
                    value={formData.employee_type}
                    onValueChange={(value) => setFormData({ ...formData, employee_type: value as "teaching" | "administrative" | "support" })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="teaching">Teaching Staff</SelectItem>
                      <SelectItem value="administrative">Administrative Staff</SelectItem>
                      <SelectItem value="support">Support Staff</SelectItem>
                    </SelectContent>
                  </Select>
                </Box>
              </Box>
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="department_id">Department (Optional)</Label>
                  <Select
                    value={formData.department_id}
                    onValueChange={(value) => setFormData({ ...formData, department_id: value })}
                  >
                    <SelectTrigger sx={{ bgcolor: 'background.default' }}>
                      <SelectValue placeholder="Select department (optional)" />
                    </SelectTrigger>
                    <SelectContent sx={{ zIndex: 50, bgcolor: 'background.paper' }}>
                      <SelectItem value="">None (assign later)</SelectItem>
                      {departments?.length === 0 ? (
                        <Box sx={{ p: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
                          No departments found. You can create departments from the Staff page.
                        </Box>
                      ) : (
                        departments?.map((dept: unknown) => (
                          <SelectItem key={dept.id} value={dept.id}>
                            <Box sx={{ display: 'flex', flexDirection: 'column' }}>
                              <Box component="span" sx={{ fontWeight: 500 }}>{dept.name}</Box>
                              <Box component="span" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{dept.code}</Box>
                            </Box>
                          </SelectItem>
                        ))
                      )}
                    </SelectContent>
                  </Select>
                  <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                    {departments?.length === 0
                      ? "Create departments from the Staff page to organize staff members"
                      : "Assign staff to a department for better organization"}
                  </Box>
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="hire_date">Hire Date</Label>
                  <Input
                    id="hire_date"
                    type="date"
                    value={formData.hire_date}
                    onChange={(e) => setFormData({ ...formData, hire_date: e.target.value })}
                  />
                </Box>
              </Box>
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="salary">Salary (KES)</Label>
                  <Input
                    id="salary"
                    type="number"
                    min="0"
                    step="0.01"
                    value={formData.salary}
                    onChange={(e) => setFormData({ ...formData, salary: e.target.value })}
                  />
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="qualifications">Qualifications</Label>
                  <Input
                    id="qualifications"
                    value={formData.qualifications}
                    onChange={(e) => setFormData({ ...formData, qualifications: e.target.value })}
                    placeholder="e.g., B.Ed Mathematics, M.Sc Physics"
                  />
                </Box>
              </Box>
            </Box>

            {/* Emergency Contact */}
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600 }}>Emergency Contact</Box>
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="emergency_contact_name">Contact Name</Label>
                  <Input
                    id="emergency_contact_name"
                    value={formData.emergency_contact_name}
                    onChange={(e) => setFormData({ ...formData, emergency_contact_name: e.target.value })}
                  />
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="emergency_contact_phone">Contact Phone</Label>
                  <Input
                    id="emergency_contact_phone"
                    value={formData.emergency_contact_phone}
                    onChange={(e) => setFormData({ ...formData, emergency_contact_phone: e.target.value })}
                  />
                </Box>
              </Box>
            </Box>

            {/* Course & Class Assignment (for Teachers) */}
            {formData.role === "teacher" && (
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

                  {/* Selected Courses */}
                  {selectedCourses.length > 0 && (
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, p: 1, border: 1, borderColor: 'divider', borderRadius: 1 }}>
                      {selectedCourses.map((courseId) => {
                        const course = availableCourses?.find((c: unknown) => c.id === courseId);
                        return (
                          <Badge key={courseId} variant="secondary" sx={{ gap: 0.5 }}>
                            {course?.name} ({course?.code})
                            <CloseIcon
                              sx={{ height: 12, width: 12, cursor: 'pointer' }}
                              onClick={() => setSelectedCourses(prev => prev.filter(id => id !== courseId))}
                            />
                          </Badge>
                        );
                      })}
                    </Box>
                  )}

                  {/* Course List */}
                  {courseSearch && (
                    <ScrollArea sx={{ height: 192, border: 1, borderColor: 'divider', borderRadius: 1 }}>
                      <Box sx={{ p: 1, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                        {availableCourses
                          ?.filter((course: unknown) =>
                            course.name.toLowerCase().includes(courseSearch.toLowerCase()) ||
                            course.code.toLowerCase().includes(courseSearch.toLowerCase())
                          )
                          .map((course: unknown) => (
                            <Box
                              key={course.id}
                              sx={{ p: 1, borderRadius: 1, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between', '&:hover': { bgcolor: 'action.selected' } }}
                              onClick={() => {
                                if (!selectedCourses.includes(course.id)) {
                                  setSelectedCourses(prev => [...prev, course.id]);
                                }
                                setCourseSearch("");
                              }}
                            >
                              <div>
                                <Box component="p" sx={{ fontWeight: 500 }}>{course.name}</Box>
                                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                                  {course.code} • {course.programs?.name} • {course.departments?.name}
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

                  {/* Selected Classes */}
                  {selectedClasses.length > 0 && (
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, p: 1, border: 1, borderColor: 'divider', borderRadius: 1 }}>
                      {selectedClasses.map((classId) => {
                        const classItem = availableClasses?.find((c: unknown) => c.id === classId);
                        return (
                          <Badge key={classId} variant="secondary" sx={{ gap: 0.5 }}>
                            {classItem?.name}
                            <CloseIcon
                              sx={{ height: 12, width: 12, cursor: 'pointer' }}
                              onClick={() => setSelectedClasses(prev => prev.filter(id => id !== classId))}
                            />
                          </Badge>
                        );
                      })}
                    </Box>
                  )}

                  {/* Class List */}
                  {classSearch && (
                    <ScrollArea sx={{ height: 192, border: 1, borderColor: 'divider', borderRadius: 1 }}>
                      <Box sx={{ p: 1, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                        {availableClasses
                          ?.filter((cls: unknown) =>
                            cls.name.toLowerCase().includes(classSearch.toLowerCase())
                          )
                          .map((cls: unknown) => (
                            <Box
                              key={cls.id}
                              sx={{ p: 1, borderRadius: 1, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between', '&:hover': { bgcolor: 'action.selected' } }}
                              onClick={() => {
                                if (!selectedClasses.includes(cls.id)) {
                                  setSelectedClasses(prev => [...prev, cls.id]);
                                }
                                setClassSearch("");
                              }}
                            >
                              <div>
                                <Box component="p" sx={{ fontWeight: 500 }}>{cls.name}</Box>
                                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                                  {cls.programs?.name}
                                </Box>
                              </div>
                            </Box>
                          ))}
                      </Box>
                    </ScrollArea>
                  )}
                </Box>
              </Box>
            )}
          </Box>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={createMutation.isPending || updateMutation.isPending}
            >
              {(createMutation.isPending || updateMutation.isPending) && "Saving..."}
              {!createMutation.isPending && !updateMutation.isPending && (staff ? "Update Staff" : "Add Staff")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
