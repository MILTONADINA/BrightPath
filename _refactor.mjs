import fs from 'fs';
import path from 'path';

function refactorFile(filePath, transforms) {
  let content = fs.readFileSync(filePath, 'utf8');
  for (const t of transforms) {
    if (t.type === 'replace') {
      const idx = content.indexOf(t.find);
      if (idx === -1) {
        console.log(`  WARN: Could not find pattern in ${filePath}: ${t.find.substring(0, 60)}...`);
        continue;
      }
      content = content.substring(0, idx) + t.replace + content.substring(idx + t.find.length);
      console.log(`  Replaced: ${t.desc || t.find.substring(0, 40)}`);
    } else if (t.type === 'regex') {
      const re = new RegExp(t.pattern, t.flags || 'g');
      if (!re.test(content)) {
        console.log(`  WARN: Regex not found in ${filePath}: ${t.pattern.substring(0, 60)}`);
        content = content; // reset lastIndex
      } else {
        content = content.replace(new RegExp(t.pattern, t.flags || 'g'), t.replace);
        console.log(`  Regex replaced: ${t.desc || t.pattern.substring(0, 40)}`);
      }
    }
  }
  fs.writeFileSync(filePath, content);
  // Verify no supabase references remain
  const remaining = (content.match(/supabase/gi) || []).length;
  console.log(`  Supabase references remaining: ${remaining}`);
  return remaining;
}

// ============================================================
// 4. GradeEntryDetail.tsx
// ============================================================
console.log('\n=== Refactoring GradeEntryDetail.tsx ===');
{
  const fp = 'src/pages/teacher/GradeEntryDetail.tsx';
  let c = fs.readFileSync(fp, 'utf8');
  
  // Add API imports after backendApi import
  c = c.replace(
    'import { backendApi } from "@/lib/backend-api";',
    'import { backendApi } from "@/lib/backend-api";\nimport { fetchAssessmentById } from "@/lib/api/grades";\nimport { fetchGradeRoster, saveGrades } from "@/lib/api/teacher";'
  );
  
  // Replace assessment query - find the supabase.from("assessments") block
  c = c.replace(
    /const \{ data, error \} = await supabase\s+\.from\("assessments"\)\s+\.select\(`[\s\S]*?`\)\s+\.eq\("id", assessmentId\)\s+\.single\(\);\s+if \(error\) throw error;\s+return data;/,
    'return fetchAssessmentById(assessmentId);'
  );
  
  // Replace the entire roster query body (from "// Get current term" to the return)
  c = c.replace(
    /\/\/ Get current term\s+const \{ data: currentTerm \} = await supabase[\s\S]*?\.maybeSingle\(\);\s+\/\/ Get Students enrolled in this class\s+const \{ data: enrollments, error: studentsError \} = await supabase[\s\S]*?\.eq\("status", "active"\);\s+if \(studentsError\) throw studentsError;\s+\/\/ Get Existing Grades for this assessment \+ class \+ subject\s+const \{ data: existingGrades, error: gradesError \} = await supabase[\s\S]*?\.eq\("tenant_id", profile\.tenant_id\);\s+if \(gradesError\) throw gradesError;\s+\/\/ Create grade lookup\s+const gradeMap = new Map\(existingGrades\?\.map\(g => \[g\.student_id, g\]\) \|\| \[\]\);\s+\/\/ Map students with their grades\s+const students = \(enrollments \|\| \[\]\)\.map\(enrollment => \{[\s\S]*?\}\);\s+return \{[\s\S]*?\};/,
    `const roster = await fetchGradeRoster(profile.tenant_id, assessmentId, classId, subjectId);

            const students = (roster.students || []).map(s => ({
                id: s.student_id || s.id,
                name: s.name || "Unknown",
                admNo: s.admission_number || "N/A",
                existingGrade: s.marks != null ? { id: s.id, student_id: s.student_id || s.id, marks_obtained: s.marks, remarks: s.grade || "" } : null,
            }));

            return {
                students,
                termId: "",
                gradeCount: students.filter(s => s.existingGrade).length,
            };`
  );
  
  // Replace the save mutation body - the upsert block
  c = c.replace(
    /const now = new Date\(\)\.toISOString\(\);\s+\/\/ Prepare upsert data\s+const upsertData = modifiedGrades\.map[\s\S]*?\}\)\);\s+const \{ error \} = await supabase\s+\.from\("grades"\)\s+\.upsert\(upsertData, \{[\s\S]*?\}\);\s+if \(error\) throw error;/,
    `await saveGrades(
                profile.tenant_id,
                assessmentId,
                classId,
                subjectId,
                rosterData?.termId || "",
                profile.id,
                assessment?.max_marks || 100,
                modifiedGrades.map(g => ({
                    student_id: g.student_id,
                    marks: Number(g.marks_obtained),
                    grade: g.remarks || undefined,
                }))
            );`
  );
  
  fs.writeFileSync(fp, c);
  const remaining = (c.match(/supabase/gi) || []).length;
  console.log(`  Supabase references remaining: ${remaining}`);
}

console.log('\nDone with GradeEntryDetail.tsx');
