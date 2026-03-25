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
import Box from "@mui/material/Box";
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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Report Cards Generator" description="Generate and download student report cards" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Single Report</CardTitle>
            <PersonIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '0.875rem' }}>Generate for one student</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Bulk Generation</CardTitle>
            <ClassIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '0.875rem' }}>Generate for entire class</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Format</CardTitle>
            <DescriptionIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '0.875rem' }}>PDF Download</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Status</CardTitle>
            <DownloadIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '0.875rem' }}>{generateSingle.isPending || generateBulk.isPending ? "Generating..." : "Ready"}</Box></CardContent>
        </Card>
      </Box>

      <Tabs defaultValue="single" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <TabsList><TabsTrigger value="single">Single Student</TabsTrigger><TabsTrigger value="bulk">Bulk (Class)</TabsTrigger></TabsList>

        <TabsContent value="single">
          <Card>
            <CardHeader><CardTitle>Generate Single Report Card</CardTitle><CardDescription>Generate a report card for one student</CardDescription></CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label>Student ID</Label>
                  <Input value={studentId} onChange={(e) => setStudentId(e.target.value)} placeholder="Enter student ID..." />
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label>Term ID</Label>
                  <Input value={termId} onChange={(e) => setTermId(e.target.value)} placeholder="Enter term ID..." />
                </Box>
              </Box>
              <Button onClick={handleGenerateSingle} disabled={!studentId || !termId || generateSingle.isPending}>
                {generateSingle.isPending ? <CircularProgress size={16} sx={{ mr: 1 }} /> : <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />}
                Generate & Download
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="bulk">
          <Card>
            <CardHeader><CardTitle>Generate Bulk Report Cards</CardTitle><CardDescription>Generate report cards for all students in a class</CardDescription></CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label>Class ID</Label>
                  <Input value={classId} onChange={(e) => setClassId(e.target.value)} placeholder="Enter class ID..." />
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label>Term ID</Label>
                  <Input value={bulkTermId} onChange={(e) => setBulkTermId(e.target.value)} placeholder="Enter term ID..." />
                </Box>
              </Box>
              <Button onClick={handleGenerateBulk} disabled={!classId || !bulkTermId || generateBulk.isPending}>
                {generateBulk.isPending ? <CircularProgress size={16} sx={{ mr: 1 }} /> : <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />}
                Generate All Report Cards
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </Box>
  );
}
