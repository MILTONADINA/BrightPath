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
    <div className="space-y-6 sm:space-y-4 max-w-6xl mx-auto">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3 mb-2">
            <SchoolIcon className="h-8 w-8 sm:h-6 sm:w-6 text-primary" />
            <div>
              <CardTitle className="text-3xl sm:text-2xl">Academic Structure Setup</CardTitle>
              <CardDescription className="text-lg sm:text-base mt-1">
                Step {stepNumber + 1} of {totalSteps}
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-6 sm:space-y-4">
          <Alert>
            <InfoIcon className="h-5 w-5" />
            <AlertDescription className="text-base sm:text-sm">
              Setting up your academic structure now will help you get started quickly. You can always configure this later from Settings → Academic Setup.
            </AlertDescription>
          </Alert>

          <div className="space-y-4">
            <p className="text-lg sm:text-base text-muted-foreground">
              Define your academic structure to enable features like:
            </p>
            <ul className="list-disc list-inside space-y-2 text-base sm:text-sm text-muted-foreground ml-4">
              <li>Academic years and terms for organizing the school calendar</li>
              <li>Programs (e.g., Primary, Secondary, TVET) offered at your school</li>
              <li>Class sections (e.g., Form 1A, Form 2B) for student enrollment</li>
              <li>Courses/subjects taught in each program</li>
            </ul>
          </div>

          <Tabs defaultValue="years" className="space-y-4">
            <TabsList className="grid w-full grid-cols-5 h-auto">
              <TabsTrigger value="years" className="data-[state=active]:bg-background">
                <span className="hidden lg:inline">Academic Years</span>
                <span className="lg:hidden">Years</span>
              </TabsTrigger>
              <TabsTrigger value="terms" className="data-[state=active]:bg-background">
                Terms
              </TabsTrigger>
              <TabsTrigger value="programs" className="data-[state=active]:bg-background">
                <span className="hidden lg:inline">Programs</span>
                <span className="lg:hidden">Prog</span>
              </TabsTrigger>
              <TabsTrigger value="classes" className="data-[state=active]:bg-background">
                Classes
              </TabsTrigger>
              <TabsTrigger value="courses" className="data-[state=active]:bg-background">
                Courses
              </TabsTrigger>
            </TabsList>

            <TabsContent value="years" className="space-y-4">
              <AcademicYearsTab />
            </TabsContent>

            <TabsContent value="terms" className="space-y-4">
              <TermsTab />
            </TabsContent>

            <TabsContent value="programs" className="space-y-4">
              <ProgramsTab />
            </TabsContent>

            <TabsContent value="classes" className="space-y-4">
              <ClassSectionsTab />
            </TabsContent>

            <TabsContent value="courses" className="space-y-4">
              <CoursesTab />
            </TabsContent>
          </Tabs>

          <div className="flex flex-col sm:flex-row gap-4 pt-4 border-t">
            <Button
              onClick={handleNext}
              className="flex-1 min-h-[56px] sm:min-h-[44px] touch-manipulation"
              size="lg"
            >
              Continue
              <ArrowForwardIcon className="ml-2 h-5 w-5" />
            </Button>
            {onSkip && (
              <Button
                variant="outline"
                onClick={handleSkip}
                className="min-h-[56px] sm:min-h-[44px] touch-manipulation"
                size="lg"
              >
                Skip for Now
              </Button>
            )}
          </div>

          <div className="text-center">
            <Button
              variant="ghost"
              onClick={handleSetupLater}
              className="text-sm text-muted-foreground hover:text-foreground"
            >
              I'll set this up later from Settings
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

