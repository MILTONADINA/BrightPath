export interface ImportError {
  row: number;
  field: string;
  value: unknown;
  message: string;
  suggestion: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: ImportError[];
  warnings: ImportError[];
  data: ValidatedGradeRow[];
}

/** A grade row that passed validation and can be merged into the entry grid. */
export interface ValidatedGradeRow {
  student_id: string;
  assessment_id: string;
  score: number;
  remarks: string | null;
  studentName: string;
  admissionNumber: string;
}

interface StudentInfo {
  id: string;
  name: string;
  admissionNumber: string;
}

function cleanString(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value)
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[^\w\s-]/g, "");
}

function capitalizeName(name: string): string {
  return name
    .toLowerCase()
    .split(" ")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function validateGrades(
  data: Record<string, unknown>[],
  students: StudentInfo[],
  assessmentId: string,
  totalMarks: number,
): ValidationResult {
  const errors: ImportError[] = [];
  const warnings: ImportError[] = [];
  const validData: ValidatedGradeRow[] = [];

  data.forEach((row, index) => {
    const rowNumber = index + 2;

    const admissionNumber = cleanString(
      row["Admission Number"] || row["admission_number"] || row["AdmissionNumber"]
    );
    if (!admissionNumber) {
      errors.push({
        row: rowNumber,
        field: "Admission Number",
        value: row["Admission Number"],
        message: "Admission number is required",
        suggestion: "Please provide a valid admission number in column 'Admission Number'",
      });
      return;
    }

    const student = students.find(
      (s) => s.admissionNumber.toLowerCase() === admissionNumber.toLowerCase()
    );

    if (!student) {
      errors.push({
        row: rowNumber,
        field: "Admission Number",
        value: admissionNumber,
        message: "Student not found",
        suggestion: `No student with admission number '${admissionNumber}' found in this class. Please check the admission number.`,
      });
      return;
    }

    const scoreValue = row["Score"] || row["score"] || row["Marks"] || row["marks"];
    if (scoreValue === null || scoreValue === undefined || scoreValue === "") {
      warnings.push({
        row: rowNumber,
        field: "Score",
        value: scoreValue,
        message: "Score is empty",
        suggestion: "This student will be skipped. Add a score if you want to import their grade.",
      });
      return;
    }

    const score = parseFloat(String(scoreValue).trim());
    if (isNaN(score)) {
      errors.push({
        row: rowNumber,
        field: "Score",
        value: scoreValue,
        message: "Invalid score format",
        suggestion: `'${scoreValue}' is not a valid number. Please enter a numeric score (e.g., 85 or 85.5).`,
      });
      return;
    }

    if (score < 0) {
      errors.push({
        row: rowNumber,
        field: "Score",
        value: score,
        message: "Score cannot be negative",
        suggestion: `Score ${score} is negative. Please enter a score of 0 or higher.`,
      });
      return;
    }

    if (score > totalMarks) {
      errors.push({
        row: rowNumber,
        field: "Score",
        value: score,
        message: "Score exceeds total marks",
        suggestion: `Score ${score} is greater than the maximum ${totalMarks} marks. Please enter a score between 0 and ${totalMarks}.`,
      });
      return;
    }

    const rawRemarks = row["Remarks"] || row["remarks"] || row["Comments"] || row["comments"] || "";
    const remarks = cleanString(rawRemarks);
    const capitalizedRemarks = remarks ? remarks.charAt(0).toUpperCase() + remarks.slice(1) : "";

    const providedName = cleanString(
      row["Name"] || row["name"] || row["Student Name"] || row["student_name"]
    );
    if (providedName && capitalizeName(providedName) !== student.name) {
      warnings.push({
        row: rowNumber,
        field: "Name",
        value: providedName,
        message: "Name mismatch",
        suggestion: `The name '${providedName}' doesn't match our records '${student.name}' for admission number ${admissionNumber}. The grade will still be imported.`,
      });
    }

    validData.push({
      student_id: student.id,
      assessment_id: assessmentId,
      score: score,
      remarks: capitalizedRemarks || null,
      studentName: student.name,
      admissionNumber: student.admissionNumber,
    });
  });

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    data: validData,
  };
}
