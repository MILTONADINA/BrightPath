/**
 * Bulk Operations Manager
 * Perform bulk operations on students, grades, and invoices
 */

import { useState } from "react";
import GroupWorkIcon from "@mui/icons-material/GroupWork";
import SchoolIcon from "@mui/icons-material/School";
import ReceiptIcon from "@mui/icons-material/Receipt";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useBulkEnrollStudents, useBulkGenerateInvoices, useBulkPromoteStudents } from "@/hooks/useBulkOperations";

import { ErrorState } from "@/components/shared/ErrorState";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";
export default function BulkOperationsManager() {
  const { t } = useTranslation('pages');
  const [classId, setClassId] = useState("");
  const [academicYearId, setAcademicYearId] = useState("");
  const [termId, setTermId] = useState("");
  const [dueDate, setDueDate] = useState("");

  const bulkEnroll = useBulkEnrollStudents();
  const bulkInvoice = useBulkGenerateInvoices();
  const bulkPromote = useBulkPromoteStudents();

  const isPending = bulkEnroll.isPending || bulkInvoice.isPending || bulkPromote.isPending;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Bulk Operations Manager" description="Perform bulk operations on students, grades, and invoices" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Enrollments</CardTitle>
            <SchoolIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '0.875rem' }}>Bulk enroll students</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Invoices</CardTitle>
            <ReceiptIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '0.875rem' }}>Generate invoices</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Promotions</CardTitle>
            <TrendingUpIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '0.875rem' }}>Promote students</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Status</CardTitle>
            <GroupWorkIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '0.875rem', fontWeight: 700, color: 'orange.600' }}>{isPending ? "Processing..." : "Ready"}</Box></CardContent>
        </Card>
      </Box>

      <Tabs defaultValue="enroll" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <TabsList><TabsTrigger value="enroll">Enroll</TabsTrigger><TabsTrigger value="invoice">Invoice</TabsTrigger><TabsTrigger value="promote">Promote</TabsTrigger></TabsList>

        <TabsContent value="enroll">
          <Card>
            <CardHeader><CardTitle>Bulk Enrollment</CardTitle><CardDescription>Enroll multiple students into a class</CardDescription></CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label>Class ID</Label>
                  <Input value={classId} onChange={(e) => setClassId(e.target.value)} placeholder="Enter class ID..." />
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label>Academic Year ID</Label>
                  <Input value={academicYearId} onChange={(e) => setAcademicYearId(e.target.value)} placeholder="Enter academic year ID..." />
                </Box>
              </Box>
              <Button disabled={!classId || !academicYearId || bulkEnroll.isPending} aria-label="Perform bulk enrollment">
                {bulkEnroll.isPending ? <CircularProgress size={16} sx={{ mr: 1 }} /> : <SchoolIcon sx={{ mr: 1, height: 16, width: 16 }} />}
                Bulk Enroll
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="invoice">
          <Card>
            <CardHeader><CardTitle>Bulk Invoice Generation</CardTitle><CardDescription>Generate invoices for multiple students</CardDescription></CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label>Term ID</Label>
                  <Input value={termId} onChange={(e) => setTermId(e.target.value)} placeholder="Enter term ID..." />
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label>Due Date</Label>
                  <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
                </Box>
              </Box>
              <Button disabled={!termId || !dueDate || bulkInvoice.isPending} aria-label="Generate bulk invoices">
                {bulkInvoice.isPending ? <CircularProgress size={16} sx={{ mr: 1 }} /> : <ReceiptIcon sx={{ mr: 1, height: 16, width: 16 }} />}
                Generate Invoices
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="promote">
          <Card>
            <CardHeader><CardTitle>Bulk Student Promotion</CardTitle><CardDescription>Promote multiple students to next class</CardDescription></CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label>New Class ID</Label>
                  <Input value={classId} onChange={(e) => setClassId(e.target.value)} placeholder="Enter new class ID..." />
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label>New Academic Year ID</Label>
                  <Input value={academicYearId} onChange={(e) => setAcademicYearId(e.target.value)} placeholder="Enter new academic year ID..." />
                </Box>
              </Box>
              <Button disabled={!classId || !academicYearId || bulkPromote.isPending} aria-label="Promote students in bulk">
                {bulkPromote.isPending ? <CircularProgress size={16} sx={{ mr: 1 }} /> : <TrendingUpIcon sx={{ mr: 1, height: 16, width: 16 }} />}
                Promote Students
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </Box>
  );
}
