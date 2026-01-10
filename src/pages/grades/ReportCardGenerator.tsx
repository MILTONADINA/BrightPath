/**
 * Report Card Generator
 * Generate individual and bulk report cards
 */

import { useState } from "react";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import GroupIcon from "@mui/icons-material/Group";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useGenerateReportCard, useGenerateBulkReportCards } from "@/hooks/useReportCards";

import { ErrorState } from "@/components/shared/ErrorState";
import { useTranslation } from "react-i18next";
export default function ReportCardGenerator() {
  const { t } = useTranslation('pages');
  const [studentId, setStudentId] = useState("");
  const [termId, setTermId] = useState("");
  const [classId, setClassId] = useState("");
  const [bulkTermId, setBulkTermId] = useState("");

  const generateSingle = useGenerateReportCard();
  const generateBulk = useGenerateBulkReportCards();

  const handleSingleGenerate = () => {
    if (studentId && termId) {
      generateSingle.mutate({ studentId, termId });
    }
  };

  const handleBulkGenerate = () => {
    if (classId && bulkTermId) {
      generateBulk.mutate({ classId, termId: bulkTermId });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Report Card Generator" description="Generate student report cards" />

      <Tabs defaultValue="single" className="space-y-4">
        <TabsList>
          <TabsTrigger value="single"><DescriptionIcon className="h-4 w-4 mr-2" />Single Student</TabsTrigger>
          <TabsTrigger value="bulk"><GroupIcon className="h-4 w-4 mr-2" />Bulk Class</TabsTrigger>
        </TabsList>

        <TabsContent value="single">
          <Card>
            <CardHeader>
              <CardTitle>Generate Single Report Card</CardTitle>
              <CardDescription>Generate a report card for one student</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Student ID</Label>
                  <Input value={studentId} onChange={(e) => setStudentId(e.target.value)} placeholder="Enter student ID..." />
                </div>
                <div className="space-y-2">
                  <Label>Term ID</Label>
                  <Input value={termId} onChange={(e) => setTermId(e.target.value)} placeholder="Enter term ID..." />
                </div>
              </div>
              <Button onClick={handleSingleGenerate} disabled={!studentId || !termId || generateSingle.isPending}>
                {generateSingle.isPending ? (<><CircularProgress className="h-4 w-4 mr-2" />Generating...</>) : (<><DownloadIcon className="h-4 w-4 mr-2" />Generate & Download</>)}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="bulk">
          <Card>
            <CardHeader>
              <CardTitle>Bulk Report Card Generation</CardTitle>
              <CardDescription>Generate report cards for an entire class</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Class ID</Label>
                  <Input value={classId} onChange={(e) => setClassId(e.target.value)} placeholder="Enter class ID..." />
                </div>
                <div className="space-y-2">
                  <Label>Term ID</Label>
                  <Input value={bulkTermId} onChange={(e) => setBulkTermId(e.target.value)} placeholder="Enter term ID..." />
                </div>
              </div>
              <Button onClick={handleBulkGenerate} disabled={!classId || !bulkTermId || generateBulk.isPending}>
                {generateBulk.isPending ? (<><CircularProgress className="h-4 w-4 mr-2" />Generating...</>) : (<><GroupIcon className="h-4 w-4 mr-2" />Generate All</>)}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
