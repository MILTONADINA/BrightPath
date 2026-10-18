import Box from "@mui/material/Box";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import type { TermFormEntry } from "./hooks/useSchoolSettings";

interface Props {
  isLoadingAcademic: boolean;
  isSaving: boolean;
  academicYearName: string;
  setAcademicYearName: (v: string) => void;
  terms: TermFormEntry[];
  setTerms: (t: TermFormEntry[]) => void;
  handleUpdateCalendar: () => void;
}

export function SchoolSettingsAcademicTab({ isLoadingAcademic, isSaving, academicYearName, setAcademicYearName, terms, setTerms, handleUpdateCalendar }: Props) {
  return (
    <Card>
      <CardHeader><CardTitle>Academic Year &amp; Terms</CardTitle><CardDescription>Define your academic calendar structure</CardDescription></CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {isLoadingAcademic ? <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 4 }}><LoadingSpinner /></Box> : (
          <>
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(2, 1fr)' } }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}><Label htmlFor="current-year">Academic Year Name *</Label><Input id="current-year" value={academicYearName} onChange={(e) => setAcademicYearName(e.target.value)} placeholder="e.g., 2025/2026" required /></Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}><Label htmlFor="term-structure">Term Structure</Label><Input id="term-structure" value={`${terms.length} ${terms.length === 1 ? "term" : "terms"} per year`} disabled /></Box>
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {terms.map((term, index) => (
                <Box key={term.termNumber} sx={{ border: 1, borderColor: 'divider', borderRadius: 1, p: 2 }}>
                  <Box component="h4" sx={{ fontWeight: 500, mb: 1.5 }}>{term.name}</Box>
                  <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(3, 1fr)' } }}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}><Label>Term Name</Label><Input value={term.name} onChange={(e) => { const u = [...terms]; u[index] = { ...u[index], name: e.target.value }; setTerms(u); }} /></Box>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}><Label>Start Date</Label><Input type="date" value={term.startDate} onChange={(e) => { const u = [...terms]; u[index] = { ...u[index], startDate: e.target.value }; setTerms(u); }} /></Box>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}><Label>End Date</Label><Input type="date" value={term.endDate} onChange={(e) => { const u = [...terms]; u[index] = { ...u[index], endDate: e.target.value }; setTerms(u); }} /></Box>
                  </Box>
                </Box>
              ))}
            </Box>
            <Button onClick={handleUpdateCalendar} disabled={isSaving}>{isSaving ? "Updating..." : "Update Academic Calendar"}</Button>
          </>
        )}
      </CardContent>
    </Card>
  );
}
