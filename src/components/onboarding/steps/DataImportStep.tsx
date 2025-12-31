import { useState } from "react";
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
      const blob = new Blob([data], { type: "text/csv" });
      downloadBlob(blob, name);
    });
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Bulk Data Import</CardTitle>
          <CardDescription>
            Import students, staff, academic courses (subjects), class sections
            (student groups), and course units (modules) from CSV or Excel files
          </CardDescription>
          <div className="flex items-center justify-between pt-2">
            <div className="flex gap-2">
              {allImports.map((importType) => (
                <Badge
                  key={importType}
                  variant={
                    completedImports.has(importType) ? "default" : "outline"
                  }
                >
                  {completedImports.has(importType) && (
                    <CheckCircleIcon className="h-3 w-3 mr-1" />
                  )}
                  {importType.charAt(0).toUpperCase() + importType.slice(1)}
                </Badge>
              ))}
            </div>
            <Button variant="outline" size="sm" onClick={downloadAllTemplates}>
              <DownloadIcon className="h-4 w-4 mr-2" />
              Download All Templates
            </Button>
          </div>
        </CardHeader>
      </Card>

      <Tabs defaultValue="students" className="w-full">
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="students" className="relative">
            Students
            {completedImports.has("students") && (
              <CheckCircleIcon className="h-3 w-3 absolute top-1 right-1 text-primary" />
            )}
          </TabsTrigger>
          <TabsTrigger value="staff" className="relative">
            Staff
            {completedImports.has("staff") && (
              <CheckCircleIcon className="h-3 w-3 absolute top-1 right-1 text-primary" />
            )}
          </TabsTrigger>
          <TabsTrigger value="courses" className="relative">
            Courses (Subjects)
            {completedImports.has("courses") && (
              <CheckCircleIcon className="h-3 w-3 absolute top-1 right-1 text-primary" />
            )}
          </TabsTrigger>
          <TabsTrigger value="classes" className="relative">
            Classes (Sections)
            {completedImports.has("classes") && (
              <CheckCircleIcon className="h-3 w-3 absolute top-1 right-1 text-primary" />
            )}
          </TabsTrigger>
          <TabsTrigger value="course_units" className="relative">
            Course Units
            {completedImports.has("course_units") && (
              <CheckCircleIcon className="h-3 w-3 absolute top-1 right-1 text-primary" />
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
        <CardContent className="pt-6">
          <div className="flex items-center justify-end gap-2">
            {onSkip && (
              <Button
                variant="outline"
                onClick={() => onSkip("No bulk data to import")}
              >
                Skip for Now
              </Button>
            )}
            <Button onClick={onNext}>Continue</Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function generateStudentTemplate(): string {
  return `full_name,email,phone,date_of_birth,gender,admission_number,admission_date,guardian_name,guardian_phone,guardian_email,guardian_relationship,medical_info
John Doe,john.doe@example.com,+254700000001,2005-03-15,male,STD001,2024-01-10,Jane Doe,+254700000002,jane.doe@example.com,mother,No known allergies
Mary Smith,mary.smith@example.com,+254700000003,2006-07-22,female,STD002,2024-01-10,Robert Smith,+254700000004,robert.smith@example.com,father,Asthmatic`;
}

function generateStaffTemplate(): string {
  return `full_name,email,phone,date_of_birth,gender,role,department,subject_specialization,hire_date,employment_type
Alice Johnson,alice.j@example.com,+254700000005,1985-05-12,female,teacher,Mathematics,Mathematics,2020-08-01,full_time
Bob Wilson,bob.w@example.com,+254700000006,1978-11-30,male,teacher,Science,Physics,2018-01-15,full_time`;
}

function generateCourseTemplate(): string {
  return `code,name,program,department,credits,description
MATH101,Introduction to Algebra,Form 1,Mathematics,4,Basic algebraic concepts and operations
PHYS101,Physics Fundamentals,Form 1,Science,4,Introduction to physics principles and laws
ENG101,English Language,Form 1,Languages,4,Grammar and composition fundamentals`;
}

function generateClassesTemplate(): string {
  return `name,program,capacity,academic_year
Form 1A,Form 1,40,2024
Form 2B,Form 2,38,2024
Form 3C,Form 3,35,2024`;
}

function generateCourseUnitsTemplate(): string {
  return `course_code,unit_code,unit_name,credits,order_number,description
MATH101,UNIT1,Introduction to Algebra,2,1,Basic algebraic concepts and operations
MATH101,UNIT2,Linear Equations,2,2,Solving linear equations and systems
PHYS101,UNIT1,Mechanics Fundamentals,3,1,Newton's laws and motion
PHYS101,UNIT2,Energy and Work,2,2,Work, energy, and power concepts`;
}
