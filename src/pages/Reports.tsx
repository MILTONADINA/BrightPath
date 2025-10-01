import { useState } from "react";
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
import { FileText, Download, Filter } from "lucide-react";

const Reports = () => {
  const [selectedStudent, setSelectedStudent] = useState("");
  const [selectedTerm, setSelectedTerm] = useState("");
  const [reportType, setReportType] = useState("student");

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Reports</h1>
          <p className="text-muted-foreground">
            Generate and view comprehensive academic and administrative reports
          </p>
        </div>

        <Tabs defaultValue="student" className="space-y-6">
          <TabsList>
            <TabsTrigger value="student">Student Reports</TabsTrigger>
            <TabsTrigger value="class">Class Reports</TabsTrigger>
            <TabsTrigger value="bulk">Bulk Reports</TabsTrigger>
            <TabsTrigger value="financial">Financial Reports</TabsTrigger>
            <TabsTrigger value="attendance">Attendance Reports</TabsTrigger>
          </TabsList>

          <TabsContent value="student" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Generate Student Report</CardTitle>
                <CardDescription>
                  Select a student and term to generate a comprehensive report card
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="student">Student</Label>
                    <Select value={selectedStudent} onValueChange={setSelectedStudent}>
                      <SelectTrigger id="student">
                        <SelectValue placeholder="Select student" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="student-1">John Doe</SelectItem>
                        <SelectItem value="student-2">Jane Smith</SelectItem>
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
                        <SelectItem value="term-1">Term 1</SelectItem>
                        <SelectItem value="term-2">Term 2</SelectItem>
                        <SelectItem value="term-3">Term 3</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <Button disabled={!selectedStudent}>
                  <FileText className="mr-2 h-4 w-4" />
                  Generate Report
                </Button>
              </CardContent>
            </Card>

            {selectedStudent && (
              <TermReportCard studentId={selectedStudent} termId={selectedTerm} />
            )}
          </TabsContent>

          <TabsContent value="class">
            <Card>
              <CardHeader>
                <CardTitle>Class Performance Report</CardTitle>
                <CardDescription>
                  View aggregated performance data for entire classes
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground text-center py-8">
                  Class reports coming soon
                </p>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="bulk">
            <BulkReportGenerator />
          </TabsContent>

          <TabsContent value="financial">
            <Card>
              <CardHeader>
                <CardTitle>Financial Reports</CardTitle>
                <CardDescription>
                  Fee collection, outstanding balances, and payment trends
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground text-center py-8">
                  Financial reports coming soon
                </p>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="attendance">
            <Card>
              <CardHeader>
                <CardTitle>Attendance Reports</CardTitle>
                <CardDescription>
                  Attendance trends, patterns, and alerts
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground text-center py-8">
                  Attendance reports coming soon
                </p>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
};

export default Reports;
