import { useState } from "react";
import DescriptionIcon from "@mui/icons-material/Description";

import { DashboardLayout } from "@/components/DashboardLayout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TermReportCard } from "@/components/reports/TermReportCard";
import { BulkReportGenerator } from "@/components/reports/BulkReportGenerator";
import { ClassReportCard } from "@/components/reports/ClassReportCard";
import { FinancialReportCard } from "@/components/reports/FinancialReportCard";
import { AttendanceReportCard } from "@/components/reports/AttendanceReportCard";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchStudentsBasicList } from "@/lib/api/students";
import { fetchReportTerms } from "@/lib/api/reports";
import { useAuth } from "@/contexts/AuthContext";
import type { StudentWithProfile } from "@/types/database";
import Box from "@mui/material/Box";

const Reports = () => {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [selectedStudent, setSelectedStudent] = useState("");
  const [selectedTerm, setSelectedTerm] = useState("");
  useState("student");

  // Re-generate (refetch) the composed report card for the selected student.
  const handleGenerateReport = () => {
    if (!selectedStudent) return;
    // Match the key TermReportCard registers: ["student-report", id, termId]
    // where termId is exactly the selectedTerm prop it receives.
    void queryClient.invalidateQueries({
      queryKey: ["student-report", selectedStudent, selectedTerm],
    }); // void: invalidateQueries does not reject by default
  };

  // Fetch students
  const { data: students, isLoading: studentsLoading, isError: studentsError } = useQuery({
    queryKey: ["students-for-reports", profile?.school_id],
    queryFn: async () => {
      const list = await fetchStudentsBasicList();
      return list.map((s) => ({
        id: s.id,
        admission_number: s.admission_number,
        profiles: { full_name: s.full_name },
      }));
    },
    enabled: !!profile?.school_id
  });

  // Fetch real term rows. Academic-year IDs are a different UUID namespace and
  // must never be passed to term-scoped grade and attendance contracts.
  const { data: terms, isLoading: termsLoading, isError: termsError } = useQuery({
    queryKey: ["report-terms", profile?.school_id],
    queryFn: fetchReportTerms,
    enabled: !!profile?.school_id
  });

  return (
    <DashboardLayout>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <div>
          <Box component="h1" sx={{ fontSize: { md: '2.25rem' }, fontWeight: 700 }}>Reports</Box>
          <Box component="p" sx={{ fontSize: { sm: '1rem' }, color: 'text.secondary', mt: { sm: 0.5 } }}>
            Generate and view comprehensive academic and administrative reports
          </Box>
        </div>

        <Tabs defaultValue="student" sx={{ display: { md: 'flex' }, flexDirection: { md: 'column' }, gap: { md: 3 } }}>
          <TabsList sx={{ width: { sm: 'auto' }, flexWrap: 'wrap', height: 'auto', gap: { sm: 0.5 }, p: { md: 0.5 } }}>
            <TabsTrigger value="student" sx={{ fontSize: { md: '0.875rem' }, minHeight: { md: '36px' }, px: { md: 1.5 }, flex: 1 }}>
              <Box component="span" sx={{ display: { sm: 'inline' } }}>Student Reports</Box>
              <Box component="span" sx={{ display: { sm: 'none' } }}>Student</Box>
            </TabsTrigger>
            <TabsTrigger value="class" sx={{ fontSize: { md: '0.875rem' }, minHeight: { md: '36px' }, px: { md: 1.5 }, flex: 1 }}>
              <Box component="span" sx={{ display: { sm: 'inline' } }}>Class Reports</Box>
              <Box component="span" sx={{ display: { sm: 'none' } }}>Class</Box>
            </TabsTrigger>
            <TabsTrigger value="bulk" sx={{ fontSize: { md: '0.875rem' }, minHeight: { md: '36px' }, px: { md: 1.5 }, flex: 1 }}>
              <Box component="span" sx={{ display: { sm: 'inline' } }}>Bulk Reports</Box>
              <Box component="span" sx={{ display: { sm: 'none' } }}>Bulk</Box>
            </TabsTrigger>
            <TabsTrigger value="financial" sx={{ fontSize: { md: '0.875rem' }, minHeight: { md: '36px' }, px: { md: 1.5 }, flex: 1 }}>
              <Box component="span" sx={{ display: { sm: 'inline' } }}>Financial Reports</Box>
              <Box component="span" sx={{ display: { sm: 'none' } }}>Financial</Box>
            </TabsTrigger>
            <TabsTrigger value="attendance" sx={{ fontSize: { md: '0.875rem' }, minHeight: { md: '36px' }, px: { md: 1.5 }, flex: 1 }}>
              <Box component="span" sx={{ display: { sm: 'inline' } }}>Attendance Reports</Box>
              <Box component="span" sx={{ display: { sm: 'none' } }}>Attendance</Box>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="student" sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 2 } }}>
            <Card>
              <CardHeader sx={{ p: { md: 3 } }}>
                <CardTitle sx={{ fontSize: { md: '1.125rem' } }}>Generate Student Report</CardTitle>
                <CardDescription sx={{ fontSize: { md: '0.875rem' }, mt: { md: 0.5 } }}>
                  Select a student and term to generate a comprehensive report card
                </CardDescription>
              </CardHeader>
              <CardContent sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 2 }, p: { md: 3 } }}>
                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Label htmlFor="student">Student</Label>
                    <Select value={selectedStudent} onValueChange={setSelectedStudent}>
                      <SelectTrigger id="student">
                        <SelectValue placeholder="Select student" />
                      </SelectTrigger>
                      <SelectContent>
                        {studentsLoading && (
                          <Box sx={{ px: 2, py: 1.5, fontSize: '0.875rem', color: 'text.secondary' }}>Loading students…</Box>
                        )}
                        {studentsError && (
                          <Box sx={{ px: 2, py: 1.5, fontSize: '0.875rem', color: 'error.main' }}>Unable to load students. Please refresh.</Box>
                        )}
                        {!studentsLoading && !studentsError && (students?.length ?? 0) === 0 && (
                          <Box sx={{ px: 2, py: 1.5, fontSize: '0.875rem', color: 'text.secondary' }}>No students found</Box>
                        )}
                        {students?.map((student) => {
                          const studentWithProfile = student as StudentWithProfile;
                          return (
                            <SelectItem key={studentWithProfile.id} value={studentWithProfile.id}>
                              {studentWithProfile.profiles?.full_name} ({studentWithProfile.admission_number})
                            </SelectItem>
                          );
                        })}
                      </SelectContent>
                    </Select>
                  </Box>

                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Label htmlFor="term">Term</Label>
                    <Select value={selectedTerm} onValueChange={setSelectedTerm}>
                      <SelectTrigger id="term">
                        <SelectValue placeholder="Select term" />
                      </SelectTrigger>
                      <SelectContent>
                        {termsLoading && (
                          <Box sx={{ px: 2, py: 1.5, fontSize: '0.875rem', color: 'text.secondary' }}>Loading terms…</Box>
                        )}
                        {termsError && (
                          <Box sx={{ px: 2, py: 1.5, fontSize: '0.875rem', color: 'error.main' }}>Unable to load terms. Please refresh.</Box>
                        )}
                        {!termsLoading && !termsError && (terms?.length ?? 0) === 0 && (
                          <Box sx={{ px: 2, py: 1.5, fontSize: '0.875rem', color: 'text.secondary' }}>No terms found</Box>
                        )}
                        {terms?.map((term) => (
                          <SelectItem key={term.id} value={term.id}>
                            {term.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Box>
                </Box>

                <Button disabled={!selectedStudent || !selectedTerm} onClick={handleGenerateReport}>
                  <DescriptionIcon sx={{ mr: 1, height: 16, width: 16 }} />
                  Generate Report
                </Button>
              </CardContent>
            </Card>

            {selectedStudent && selectedTerm && (
              <TermReportCard studentId={selectedStudent} termId={selectedTerm} />
            )}
          </TabsContent>

          <TabsContent value="class">
            <ClassReportCard />
          </TabsContent>

          <TabsContent value="bulk">
            <BulkReportGenerator />
          </TabsContent>

          <TabsContent value="financial">
            <FinancialReportCard />
          </TabsContent>

          <TabsContent value="attendance">
            <AttendanceReportCard />
          </TabsContent>
        </Tabs>
      </Box>
    </DashboardLayout>
  );
};

export default Reports;
