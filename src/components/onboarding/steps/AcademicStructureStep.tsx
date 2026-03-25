/**
 * Academic Structure Setup Step
 * Optional onboarding step for configuring academic years, terms, programs, classes, and courses
 * Matches specification: Academic Structure Setup (highly encouraged but skippable)
 */

import { useState } from "react";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import InfoIcon from "@mui/icons-material/Info";
import SchoolIcon from "@mui/icons-material/School";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AcademicYearsTab } from "@/components/academic/AcademicYearsTab";
import { TermsTab } from "@/components/academic/TermsTab";
import { ProgramsTab } from "@/components/academic/ProgramsTab";
import { ClassSectionsTab } from "@/components/academic/ClassSectionsTab";
import { CoursesTab } from "@/components/academic/CoursesTab";
import type { OnboardingStepProps } from "@/types/onboarding";
import { Box } from "@mui/material";

export function AcademicStructureStep({ onNext, onSkip, stepNumber, totalSteps }: OnboardingStepProps) {
  const navigate = useNavigate();

  const handleSkip = () => {
    if (onSkip) {
      onSkip("Will set up academic structure later");
    }
  };

  const handleNext = () => {
    // Allow proceeding even if not fully set up (can be done later)
    onNext();
  };

  const handleSetupLater = () => {
    // Navigate to academic setup page
    navigate("/academic-setup");
    onNext();
  };

  return (
    <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 2 }, maxWidth: '6xl', mx: 'auto' }}>
      <Card>
        <CardHeader>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1 }}>
            <SchoolIcon sx={{ height: { sm: 24 }, width: { sm: 24 }, color: 'primary.main' }} />
            <div>
              <CardTitle sx={{ fontSize: { sm: '1.5rem' } }}>Academic Structure Setup</CardTitle>
              <CardDescription sx={{ fontSize: { sm: '1rem' }, mt: 0.5 }}>
                Step {stepNumber + 1} of {totalSteps}
              </CardDescription>
            </div>
          </Box>
        </CardHeader>
        <CardContent sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 2 } }}>
          <Alert>
            <InfoIcon sx={{ height: 20, width: 20 }} />
            <AlertDescription sx={{ fontSize: { sm: '0.875rem' } }}>
              Setting up your academic structure now will help you get started quickly. You can always configure this later from Settings → Academic Setup.
            </AlertDescription>
          </Alert>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box component="p" sx={{ fontSize: { sm: '1rem' }, color: 'text.secondary' }}>
              Define your academic structure to enable features like:
            </Box>
            <Box component="ul" sx={{ listStyleType: 'disc', listStylePosition: 'inside', display: 'flex', flexDirection: 'column', gap: 1, fontSize: { sm: '0.875rem' }, color: 'text.secondary', ml: 2 }}>
              <li>Academic years and terms for organizing the school calendar</li>
              <li>Programs (e.g., Primary, Secondary, TVET) offered at your school</li>
              <li>Class sections (e.g., Form 1A, Form 2B) for student enrollment</li>
              <li>Courses/subjects taught in each program</li>
            </Box>
          </Box>

          <Tabs defaultValue="years" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <TabsList sx={{ display: 'grid', width: '100%', gridTemplateColumns: 'repeat(5, 1fr)', height: 'auto' }}>
              {/* TODO: data-[state=active]:bg-background requires CSS data-attribute selector — use a custom TabsTrigger styled with MUI or CSS-in-JS */}
              <TabsTrigger value="years">
                <Box component="span" sx={{ display: { lg: 'inline' } }}>Academic Years</Box>
                <Box component="span" sx={{ display: { lg: 'none' } }}>Years</Box>
              </TabsTrigger>
              <TabsTrigger value="terms">Terms</TabsTrigger>
              <TabsTrigger value="programs">
                <Box component="span" sx={{ display: { lg: 'inline' } }}>Programs</Box>
                <Box component="span" sx={{ display: { lg: 'none' } }}>Prog</Box>
              </TabsTrigger>
              <TabsTrigger value="classes">Classes</TabsTrigger>
              <TabsTrigger value="courses">Courses</TabsTrigger>
            </TabsList>

            <TabsContent value="years" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <AcademicYearsTab />
            </TabsContent>

            <TabsContent value="terms" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <TermsTab />
            </TabsContent>

            <TabsContent value="programs" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <ProgramsTab />
            </TabsContent>

            <TabsContent value="classes" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <ClassSectionsTab />
            </TabsContent>

            <TabsContent value="courses" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <CoursesTab />
            </TabsContent>
          </Tabs>

          <Box sx={{ display: 'flex', flexDirection: { sm: 'row' }, gap: 2, pt: 2, borderTop: 1, borderColor: 'divider' }}>
            <Button
              onClick={handleNext}
              sx={{ flex: 1, minHeight: '56px' }}
              size="lg"
            >
              Continue
              <ArrowForwardIcon sx={{ ml: 1, height: 20, width: 20 }} />
            </Button>
            {onSkip && (
              <Button
                variant="outline"
                onClick={handleSkip}
                sx={{ minHeight: '56px' }}
                size="lg"
              >
                Skip for Now
              </Button>
            )}
          </Box>

          <Box sx={{ textAlign: 'center' }}>
            <Button
              variant="ghost"
              onClick={handleSetupLater}
              sx={{ fontSize: '0.875rem', color: 'text.secondary', '&:hover': { color: 'text.primary' } }}
            >
              I'll set this up later from Settings
            </Button>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}

