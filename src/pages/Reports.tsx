import { useState } from "react";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import FilterListIcon from "@mui/icons-material/FilterList";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
import { TermReportCard } from "@/components/reports/TermReportCard";
import { BulkReportGenerator } from "@/components/reports/BulkReportGenerator";
import { ClassReportCard } from "@/components/reports/ClassReportCard";
import { FinancialReportCard } from "@/components/reports/FinancialReportCard";
import { AttendanceReportCard } from "@/components/reports/AttendanceReportCard";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import type { StudentWithProfile } from "@/types/database";

const Reports = () => {
  const { profile } = useAuth();
  const [selectedStudent, setSelectedStudent] = useState("");
  const [selectedTerm, setSelectedTerm] = useState("");
  const [reportType, setReportType] = useState("student");

  // Fetch students
  const { data: students } = useQuery({
    queryKey: ["students-for-reports", profile?.school_id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("students")
        .select(`
          id,
          admission_number,
          profiles!inner (
            full_name
          )
        `)
        .eq("profiles.school_id", profile?.school_id)
        .order("profiles(full_name)");

      if (error) throw error;
      return data || [];
    },
    enabled: !!profile?.school_id
  });

  // Fetch academic years/terms
  const { data: terms } = useQuery({
    queryKey: ["academic-years", profile?.school_id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("academic_years")
        .select("id, name")
        .eq("school_id", profile?.school_id)
        .order("name", { ascending: false });

      if (error) throw error;
      return data || [];
    },
    enabled: !!profile?.school_id
  });

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-4xl sm:text-3xl md:text-4xl font-bold">Reports</h1>
          <p className="text-lg sm:text-base text-muted-foreground mt-2 sm:mt-1">
            Generate and view comprehensive academic and administrative reports
          </p>
        </div>

        <Tabs defaultValue="student" className="space-y-6 sm:space-y-5 md:space-y-6">
          <TabsList className="w-full sm:w-auto flex-wrap h-auto gap-2 sm:gap-1 p-2 sm:p-1.5 md:p-1">
            <TabsTrigger value="student" className="text-lg sm:text-base md:text-sm min-h-[56px] sm:min-h-[48px] md:min-h-[36px] px-5 sm:px-4 md:px-3 touch-manipulation flex-1 sm:flex-initial">
              <span className="hidden sm:inline">Student Reports</span>
              <span className="sm:hidden">Student</span>
            </TabsTrigger>
            <TabsTrigger value="class" className="text-lg sm:text-base md:text-sm min-h-[56px] sm:min-h-[48px] md:min-h-[36px] px-5 sm:px-4 md:px-3 touch-manipulation flex-1 sm:flex-initial">
              <span className="hidden sm:inline">Class Reports</span>
              <span className="sm:hidden">Class</span>
            </TabsTrigger>
            <TabsTrigger value="bulk" className="text-lg sm:text-base md:text-sm min-h-[56px] sm:min-h-[48px] md:min-h-[36px] px-5 sm:px-4 md:px-3 touch-manipulation flex-1 sm:flex-initial">
              <span className="hidden sm:inline">Bulk Reports</span>
              <span className="sm:hidden">Bulk</span>
            </TabsTrigger>
            <TabsTrigger value="financial" className="text-lg sm:text-base md:text-sm min-h-[56px] sm:min-h-[48px] md:min-h-[36px] px-5 sm:px-4 md:px-3 touch-manipulation flex-1 sm:flex-initial">
              <span className="hidden sm:inline">Financial Reports</span>
              <span className="sm:hidden">Financial</span>
            </TabsTrigger>
            <TabsTrigger value="attendance" className="text-lg sm:text-base md:text-sm min-h-[56px] sm:min-h-[48px] md:min-h-[36px] px-5 sm:px-4 md:px-3 touch-manipulation flex-1 sm:flex-initial">
              <span className="hidden sm:inline">Attendance Reports</span>
              <span className="sm:hidden">Attendance</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="student" className="space-y-5 sm:space-y-4">
            <Card>
              <CardHeader className="p-6 sm:p-5 md:p-6">
                <CardTitle className="text-2xl sm:text-xl md:text-lg">Generate Student Report</CardTitle>
                <CardDescription className="text-lg sm:text-base md:text-sm mt-2 sm:mt-1.5 md:mt-1">
                  Select a student and term to generate a comprehensive report card
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5 sm:space-y-4 p-6 sm:p-5 md:p-6">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="student">Student</Label>
                    <Select value={selectedStudent} onValueChange={setSelectedStudent}>
                      <SelectTrigger id="student">
                        <SelectValue placeholder="Select student" />
                      </SelectTrigger>
                      <SelectContent>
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
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="term">Term</Label>
                    <Select value={selectedTerm} onValueChange={setSelectedTerm}>
                      <SelectTrigger id="term">
                        <SelectValue placeholder="Select term" />
                      </SelectTrigger>
                      <SelectContent>
                        {terms?.map((term) => (
                          <SelectItem key={term.id} value={term.id}>
                            {term.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <Button disabled={!selectedStudent}>
                  <DescriptionIcon className="mr-2 h-4 w-4" />
                  Generate Report
                </Button>
              </CardContent>
            </Card>

            {selectedStudent && (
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
      </div>
    </DashboardLayout>
  );
};

export default Reports;
