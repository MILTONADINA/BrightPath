import { useState } from "react";
import { createCsvBlob } from '@/lib/exports/portal-export';
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DownloadIcon from "@mui/icons-material/Download";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { OnboardingStepProps } from "@/types/onboarding";
import { StudentImport } from "./imports/StudentImport";
import { StaffImport } from "./imports/StaffImport";
import { CourseImport } from "./imports/CourseImport";
import { ClassesImport } from "./imports/ClassesImport";
import { CourseUnitsImport } from "./imports/CourseUnitsImport";
import { downloadBlob } from "@/lib/utils/download";
import { serializeCsvTemplate, buildCsv, parseCsvRows } from '@/lib/csv/serializeCsv';
import { Box } from "@mui/material";

export function DataImportStep({
  onNext,
  onSkip,
  correlationId,
}: OnboardingStepProps) {
  const [completedImports, setCompletedImports] = useState<Set<string>>(
    new Set()
  );

  const handleImportComplete = (importType: string) => {
    setCompletedImports((prev) => new Set(prev).add(importType));
  };

  const allImports = [
    "students",
    "staff",
    "courses",
    "classes",
    "course_units",
  ];

  const downloadAllTemplates = () => {
    // Trigger downloads for all templates
    const templates = [
      { name: "students_template.csv", data: generateStudentTemplate() },
      { name: "staff_template.csv", data: generateStaffTemplate() },
      { name: "courses_template.csv", data: generateCourseTemplate() },
      { name: "classes_template.csv", data: generateClassesTemplate() },
      {
        name: "course_units_template.csv",
        data: generateCourseUnitsTemplate(),
      },
    ];

    templates.forEach(({ name, data }) => {
      const blob = createCsvBlob(buildCsv(parseCsvRows(data)));
      downloadBlob(blob, name);
    });
  };

  return (
    <Box sx={{ maxWidth: '4xl', mx: 'auto', display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Card>
        <CardHeader>
          <CardTitle>Bulk Data Import</CardTitle>
          <CardDescription>
            Import students, staff, academic courses (subjects), class sections
            (student groups), and course units (modules) from CSV or Excel files
          </CardDescription>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pt: 1 }}>
            <Box sx={{ display: 'flex', gap: 1 }}>
              {allImports.map((importType) => (
                <Badge
                  key={importType}
                  variant={
                    completedImports.has(importType) ? "default" : "outline"
                  }
                >
                  {completedImports.has(importType) && (
                    <CheckCircleIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                  )}
                  {importType.charAt(0).toUpperCase() + importType.slice(1)}
                </Badge>
              ))}
            </Box>
            <Button variant="outline" size="sm" onClick={downloadAllTemplates}>
              <DownloadIcon sx={{ height: 16, width: 16, mr: 1 }} />
              Download All Templates
            </Button>
          </Box>
        </CardHeader>
      </Card>

      <Tabs defaultValue="students" sx={{ width: '100%' }}>
        <TabsList sx={{ display: 'grid', width: '100%', gridTemplateColumns: 'repeat(5, 1fr)' }}>
          <TabsTrigger value="students" sx={{ position: 'relative' }}>
            Students
            {completedImports.has("students") && (
              <CheckCircleIcon sx={{ height: 12, width: 12, position: 'absolute', top: 4, right: 4, color: 'primary.main' }} />
            )}
          </TabsTrigger>
          <TabsTrigger value="staff" sx={{ position: 'relative' }}>
            Staff
            {completedImports.has("staff") && (
              <CheckCircleIcon sx={{ height: 12, width: 12, position: 'absolute', top: 4, right: 4, color: 'primary.main' }} />
            )}
          </TabsTrigger>
          <TabsTrigger value="courses" sx={{ position: 'relative' }}>
            Courses (Subjects)
            {completedImports.has("courses") && (
              <CheckCircleIcon sx={{ height: 12, width: 12, position: 'absolute', top: 4, right: 4, color: 'primary.main' }} />
            )}
          </TabsTrigger>
          <TabsTrigger value="classes" sx={{ position: 'relative' }}>
            Classes (Sections)
            {completedImports.has("classes") && (
              <CheckCircleIcon sx={{ height: 12, width: 12, position: 'absolute', top: 4, right: 4, color: 'primary.main' }} />
            )}
          </TabsTrigger>
          <TabsTrigger value="course_units" sx={{ position: 'relative' }}>
            Course Units
            {completedImports.has("course_units") && (
              <CheckCircleIcon sx={{ height: 12, width: 12, position: 'absolute', top: 4, right: 4, color: 'primary.main' }} />
            )}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="students">
          <StudentImport
            onComplete={() => handleImportComplete("students")}
            correlationId={correlationId}
          />
        </TabsContent>

        <TabsContent value="staff">
          <StaffImport
            onComplete={() => handleImportComplete("staff")}
            correlationId={correlationId}
          />
        </TabsContent>

        <TabsContent value="courses">
          <CourseImport
            onComplete={() => handleImportComplete("courses")}
            correlationId={correlationId}
          />
        </TabsContent>

        <TabsContent value="classes">
          <ClassesImport
            onComplete={() => handleImportComplete("classes")}
            correlationId={correlationId}
          />
        </TabsContent>

        <TabsContent value="course_units">
          <CourseUnitsImport
            onComplete={() => handleImportComplete("course_units")}
            correlationId={correlationId}
          />
        </TabsContent>
      </Tabs>

      <Card>
        <CardContent sx={{ pt: 3 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 1 }}>
            {onSkip && (
              <Button
                variant="outline"
                onClick={() => onSkip("No bulk data to import")}
              >
                Skip for Now
              </Button>
            )}
            <Button onClick={onNext}>Continue</Button>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}

function generateStudentTemplate(): string {
  const template = `full_name,email,phone,date_of_birth,gender,admission_number,admission_date,guardian_name,guardian_phone,guardian_email,guardian_relationship,medical_info
John Doe,john.doe@example.com,+254700000001,2005-03-15,male,STD001,2024-01-10,Jane Doe,+254700000002,jane.doe@example.com,mother,No known allergies
Mary Smith,mary.smith@example.com,+254700000003,2006-07-22,female,STD002,2024-01-10,Robert Smith,+254700000004,robert.smith@example.com,father,Asthmatic`;
  return serializeCsvTemplate(template);
}

function generateStaffTemplate(): string {
  const template = `full_name,email,phone,date_of_birth,gender,role,department,subject_specialization,hire_date,employment_type
Alice Johnson,alice.j@example.com,+254700000005,1985-05-12,female,teacher,Mathematics,Mathematics,2020-08-01,full_time
Bob Wilson,bob.w@example.com,+254700000006,1978-11-30,male,teacher,Science,Physics,2018-01-15,full_time`;
  return serializeCsvTemplate(template);
}

function generateCourseTemplate(): string {
  const template = `code,name,program,department,credits,description
MATH101,Introduction to Algebra,Form 1,Mathematics,4,Basic algebraic concepts and operations
PHYS101,Physics Fundamentals,Form 1,Science,4,Introduction to physics principles and laws
ENG101,English Language,Form 1,Languages,4,Grammar and composition fundamentals`;
  return serializeCsvTemplate(template);
}

function generateClassesTemplate(): string {
  const template = `name,program,capacity,academic_year
Form 1A,Form 1,40,2024
Form 2B,Form 2,38,2024
Form 3C,Form 3,35,2024`;
  return serializeCsvTemplate(template);
}

function generateCourseUnitsTemplate(): string {
  const template = `course_code,unit_code,unit_name,credits,order_number,description
MATH101,UNIT1,Introduction to Algebra,2,1,Basic algebraic concepts and operations
MATH101,UNIT2,Linear Equations,2,2,Solving linear equations and systems
PHYS101,UNIT1,Mechanics Fundamentals,3,1,Newton's laws and motion
PHYS101,UNIT2,Energy and Work,2,2,"Work, energy, and power concepts"`;
  return serializeCsvTemplate(template);
}
