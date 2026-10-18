import { useState, useMemo } from "react";
import { onActivate } from "@/lib/a11y/activate";
import CircularProgress from "@mui/material/CircularProgress";
import CloseIcon from "@mui/icons-material/Close";
import SearchIcon from "@mui/icons-material/Search";
import Users from "@mui/icons-material/People";
import {
  useAssignStudentToRoute,
  useRemoveStudentFromRoute,
  useRouteAssignments,
} from "@/hooks/useTransport";
import { useStudents } from "@/hooks/useStudents";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import Box from "@mui/material/Box";
import { ErrorState } from "@/components/shared/ErrorState";

// Assign Students Dialog Component
export function AssignStudentsDialog({
  routeId,
  routeName,
  onClose,
}: {
  routeId: string;
  routeName: string;
  onClose: () => void;
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedStudents, setSelectedStudents] = useState<string[]>([]);

  const { data: students, isLoading: studentsLoading, error: studentsError, refetch: refetchStudents } = useStudents();
  const { data: assignments, error: assignmentsError, refetch: refetchAssignments } = useRouteAssignments(routeId);
  const assignMutation = useAssignStudentToRoute();
  const removeMutation = useRemoveStudentFromRoute();

  // Get IDs of students already assigned
  const assignedStudentIds = useMemo(() => {
    return new Set(assignments?.map((a) => a.student_id) || []);
  }, [assignments]);

  // Filter students based on search
  const filteredStudents = useMemo(() => {
    if (!students) return [];
    return students.filter((student) => {
      if (assignedStudentIds.has(student.id)) return false;
      if (searchQuery) {
        const search = searchQuery.toLowerCase();
        const fullName = `${student.first_name || ""} ${student.last_name || ""}`.toLowerCase();
        const admNo = (student.admission_number || "").toLowerCase();
        return fullName.includes(search) || admNo.includes(search);
      }
      return true;
    });
  }, [students, searchQuery, assignedStudentIds]);

  const handleToggleStudent = (studentId: string) => {
    setSelectedStudents((prev) =>
      prev.includes(studentId)
        ? prev.filter((id) => id !== studentId)
        : [...prev, studentId]
    );
  };

  const handleAssignStudents = async () => {
    try {
      for (const studentId of selectedStudents) {
        await assignMutation.mutateAsync({ route_id: routeId, student_id: studentId });
      }
      setSelectedStudents([]);
      toast.success(`Assigned ${selectedStudents.length} student(s) to route`);
    } catch {
      // useAssignStudentToRoute (alias of useAssignStudentTransport) onError already toasts the failure; keep the selection
    }
  };

  const handleRemoveStudent = async (assignmentId: string) => {
    try {
      await removeMutation.mutateAsync(assignmentId);
      toast.success("Student removed from route");
    } catch {
      // useRemoveStudentFromRoute onError already toasts the failure
    }
  };

  // INV-TRUTH-001: failed student or assignment reads must not present an
  // empty assignment selector or claim that no students use this route.
  const readError = studentsError ?? assignmentsError;
  if (readError) return <ErrorState error={readError} retry={() => { void Promise.all([refetchStudents(), refetchAssignments()]); }} />;

  return (
    <Dialog open={true} onOpenChange={() => onClose()}>
      <DialogContent sx={{ maxWidth: { sm: 'lg' }, maxHeight: '90vh' }}>
        <DialogHeader>
          <DialogTitle>Assign Students to Route</DialogTitle>
          <DialogDescription>
            Manage student assignments for <strong>{routeName}</strong>
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="assign" sx={{ width: '100%' }}>
          <TabsList sx={{ display: 'grid', width: '100%', gridTemplateColumns: 'repeat(2, 1fr)' }}>
            <TabsTrigger value="assign">Assign New</TabsTrigger>
            <TabsTrigger value="current">
              Current ({assignments?.length || 0})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="assign" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ position: 'relative' }}>
              <SearchIcon sx={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', height: 16, width: 16, color: 'text.secondary' }} />
              <Input
                placeholder="Search students..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                sx={{ pl: 4.5 }}
              />
            </Box>

            <ScrollArea sx={{ height: '250px', border: 1, borderColor: 'divider', borderRadius: 1, p: 1 }}>
              {studentsLoading ? (
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
                  <CircularProgress size={24} />
                </Box>
              ) : filteredStudents.length === 0 ? (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  <Users sx={{ height: 32, width: 32, mx: 'auto', mb: 1, opacity: 0.5 }} />
                  <Box component="p" sx={{ fontSize: '0.875rem' }}>
                    {searchQuery
                      ? "No students found"
                      : "All students are already assigned"}
                  </Box>
                </Box>
              ) : (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                  {filteredStudents.map((student) => (
                    <Box
                      key={student.id} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, p: 1, borderRadius: '6px', cursor: 'pointer', '&:hover': { bgcolor: 'action.hover' } }}
                      onClick={() => handleToggleStudent(student.id)} role="button" tabIndex={0} onKeyDown={onActivate(() => { handleToggleStudent(student.id) })}>
                      <Checkbox
                        checked={selectedStudents.includes(student.id)}
                        onCheckedChange={() => handleToggleStudent(student.id)}
                      />
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Box component="p" sx={{ fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {student.first_name} {student.last_name}
                        </Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                          {student.admission_number}
                        </Box>
                      </Box>
                    </Box>
                  ))}
                </Box>
              )}
            </ScrollArea>

            {selectedStudents.length > 0 && (
              <Button
                onClick={() => { void handleAssignStudents(); /* handleAssignStudents swallows the rejection; useAssignStudentToRoute (alias of useAssignStudentTransport) onError toasts it */ }}
                disabled={assignMutation.isPending}
                sx={{ width: '100%' }}
              >
                {assignMutation.isPending && (
                  <CircularProgress size={16} sx={{ mr: 1 }} />
                )}
                Assign {selectedStudents.length} Student(s)
              </Button>
            )}
          </TabsContent>

          <TabsContent value="current" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <ScrollArea sx={{ height: '300px' }}>
              {assignments?.length === 0 ? (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  <Users sx={{ height: 32, width: 32, mx: 'auto', mb: 1, opacity: 0.5 }} />
                  <p>No students assigned to this route</p>
                </Box>
              ) : (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  {assignments?.map((assignment) => (
                    <Box
                      key={assignment.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                      <div>
                        <Box component="p" sx={{ fontWeight: 500 }}>
                          {assignment.student?.first_name} {assignment.student?.last_name}
                        </Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                          {assignment.student?.admission_number}
                        </Box>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Remove student from route"
                        onClick={() => { void handleRemoveStudent(assignment.id); /* handleRemoveStudent catches its own errors */ }}
                        disabled={removeMutation.isPending}
                      >
                        <CloseIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
                      </Button>
                    </Box>
                  ))}
                </Box>
              )}
            </ScrollArea>
          </TabsContent>
        </Tabs>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export { RouteStopsDialog } from "./RouteStopsDialog";
