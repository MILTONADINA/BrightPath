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
import { TranscriptLabelsSummary } from "@/pages/tertiary/transcripts/TranscriptLabelsSummary";
import {
  showsSeal,
  unofficialProjectionView,
  type TranscriptLabelView,
} from "@/pages/tertiary/transcripts/transcript-labels";


import Box from "@mui/material/Box";

/**
 * FR-014 / US-90.8 (BP-BLUEPRINT-0586-AC-001): a report card or transcript preview carries
 * scope and authenticity as independent labels plus pending, appealed and omitted markers.
 * A view that is not official never renders a seal, whatever its completeness.
 */
export function ReportCardPreviewLabels({ view }: { view: TranscriptLabelView }) {
  const safeView: TranscriptLabelView = showsSeal(view) ? view : { ...view, issuance: null };
  return (
    <Box component="section" aria-label="Report card labels" data-testid="report-card-preview-labels">
      <TranscriptLabelsSummary view={safeView} />
    </Box>
  );
}

/** Report cards generated here are browser-requested projections: unofficial and interim. */
const GENERATED_REPORT_CARD_VIEW = unofficialProjectionView(null);

export default function ReportCardGenerator() {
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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Report Card Generator" description="Generate student report cards" />
      <ReportCardPreviewLabels view={GENERATED_REPORT_CARD_VIEW} />

      <Tabs defaultValue="single" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <TabsList>
          <TabsTrigger value="single"><DescriptionIcon sx={{ height: 16, width: 16, mr: 1 }} />Single Student</TabsTrigger>
          <TabsTrigger value="bulk"><GroupIcon sx={{ height: 16, width: 16, mr: 1 }} />Bulk Class</TabsTrigger>
        </TabsList>

        <TabsContent value="single">
          <Card>
            <CardHeader>
              <CardTitle>Generate Single Report Card</CardTitle>
              <CardDescription>Generate a report card for one student</CardDescription>
            </CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label>Student ID</Label>
                  <Input value={studentId} onChange={(e) => setStudentId(e.target.value)} placeholder="Enter student ID..." />
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label>Term ID</Label>
                  <Input value={termId} onChange={(e) => setTermId(e.target.value)} placeholder="Enter term ID..." />
                </Box>
              </Box>
              <Button onClick={handleSingleGenerate} disabled={!studentId || !termId || generateSingle.isPending}>
                {generateSingle.isPending ? (<><CircularProgress sx={{ height: 16, width: 16, mr: 1 }} />Generating...</>) : (<><DownloadIcon sx={{ height: 16, width: 16, mr: 1 }} />Generate &amp; Download</>)}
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
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label>Class ID</Label>
                  <Input value={classId} onChange={(e) => setClassId(e.target.value)} placeholder="Enter class ID..." />
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label>Term ID</Label>
                  <Input value={bulkTermId} onChange={(e) => setBulkTermId(e.target.value)} placeholder="Enter term ID..." />
                </Box>
              </Box>
              <Button onClick={handleBulkGenerate} disabled={!classId || !bulkTermId || generateBulk.isPending}>
                {generateBulk.isPending ? (<><CircularProgress sx={{ height: 16, width: 16, mr: 1 }} />Generating...</>) : (<><GroupIcon sx={{ height: 16, width: 16, mr: 1 }} />Generate All</>)}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </Box>
  );
}
