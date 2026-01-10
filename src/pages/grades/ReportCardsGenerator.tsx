/**
 * Report Cards Generator
 * Generate and download student report cards
 */

import { useState } from "react";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import PersonIcon from "@mui/icons-material/Person";
import ClassIcon from "@mui/icons-material/Class";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useGenerateReportCard, useGenerateBulkReportCards } from "@/hooks/useReportCards";

import { ErrorState } from "@/components/shared/ErrorState";
import { useTranslation } from "react-i18next";
export default function ReportCardsGenerator() {
  const { t } = useTranslation('pages');
  const [studentId, setStudentId] = useState("");
  const [termId, setTermId] = useState("");
  const [classId, setClassId] = useState("");
  const [bulkTermId, setBulkTermId] = useState("");

  const generateSingle = useGenerateReportCard();
  const generateBulk = useGenerateBulkReportCards();

  const handleGenerateSingle = () => {
    if (studentId && termId) {
      generateSingle.mutate({ studentId, termId });
    }
  };

  const handleGenerateBulk = () => {
    if (classId && bulkTermId) {
      generateBulk.mutate({ classId, termId: bulkTermId });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Report Cards Generator" description="Generate and download student report cards" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Single Report</CardTitle>
            <PersonIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-sm">Generate for one student</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Bulk Generation</CardTitle>
            <ClassIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-sm">Generate for entire class</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Format</CardTitle>
            <DescriptionIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-sm">PDF Download</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Status</CardTitle>
            <DownloadIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-sm">{generateSingle.isPending || generateBulk.isPending ? "Generating..." : "Ready"}</div></CardContent>
        </Card>
      </div>

      <Tabs defaultValue="single" className="space-y-4">
        <TabsList><TabsTrigger value="single">Single Student</TabsTrigger><TabsTrigger value="bulk">Bulk (Class)</TabsTrigger></TabsList>

        <TabsContent value="single">
          <Card>
            <CardHeader><CardTitle>Generate Single Report Card</CardTitle><CardDescription>Generate a report card for one student</CardDescription></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label>Student ID</Label>
                  <Input value={studentId} onChange={(e) => setStudentId(e.target.value)} placeholder="Enter student ID..." />
                </div>
                <div className="space-y-2">
                  <Label>Term ID</Label>
                  <Input value={termId} onChange={(e) => setTermId(e.target.value)} placeholder="Enter term ID..." />
                </div>
              </div>
              <Button onClick={handleGenerateSingle} disabled={!studentId || !termId || generateSingle.isPending}>
                {generateSingle.isPending ? <CircularProgress size={16} className="mr-2" /> : <DownloadIcon className="mr-2 h-4 w-4" />}
                Generate & Download
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="bulk">
          <Card>
            <CardHeader><CardTitle>Generate Bulk Report Cards</CardTitle><CardDescription>Generate report cards for all students in a class</CardDescription></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label>Class ID</Label>
                  <Input value={classId} onChange={(e) => setClassId(e.target.value)} placeholder="Enter class ID..." />
                </div>
                <div className="space-y-2">
                  <Label>Term ID</Label>
                  <Input value={bulkTermId} onChange={(e) => setBulkTermId(e.target.value)} placeholder="Enter term ID..." />
                </div>
              </div>
              <Button onClick={handleGenerateBulk} disabled={!classId || !bulkTermId || generateBulk.isPending}>
                {generateBulk.isPending ? <CircularProgress size={16} className="mr-2" /> : <DownloadIcon className="mr-2 h-4 w-4" />}
                Generate All Report Cards
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
