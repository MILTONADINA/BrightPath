import re

def rf(p):
    with open(p, 'r', encoding='utf-8') as f:
        return f.read()

def wf(p, c):
    with open(p, 'w', encoding='utf-8') as f:
        f.write(c)

def rsi(c):
    return re.sub(r'import\s*\{\s*supabase\s*\}\s*from\s*["\x27]@/integrations/supabase/client["\x27];\s*\n?', '', c)

def cs(c):
    return len(re.findall(r'supabase', c, re.IGNORECASE))

results = {}
print('Script loaded')

# === File 5: DepartmentGrades.tsx ===
fp = 'src/pages/hod/DepartmentGrades.tsx'
c = rf(fp)
c = rsi(c)
c = c.replace(
    'import { useAuth } from "@/contexts/AuthContext";',
    'import { useAuth } from "@/contexts/AuthContext";\nimport { fetchDepartmentPendingGrades, verifyGrades as verifyGradesApi } from "@/lib/api/hod";'
)
# Replace pending grades query body
idx1 = c.find('// Get department courses')
idx2 = c.find('return data || [];', idx1)
if idx1 > 0 and idx2 > 0:
    idx2_end = idx2 + len('return data || [];')
    c = c[:idx1] + 'return fetchDepartmentPendingGrades(department.id);' + c[idx2_end:]

# Replace verify mutation body  
idx1 = c.find('// Update grades to hod_verified status')
if idx1 < 0:
    idx1 = c.find('mutationFn: async (gradeIds: string[]) => {')
if idx1 > 0:
    idx2 = c.find('return gradeIds.length;', idx1)
    if idx2 > 0:
        # Find the start of the block after the error check
        block_start = c.find('if (!profile?.tenant_id', idx1)
        if block_start < 0:
            block_start = idx1
        block_end = idx2 + len('return gradeIds.length;')
        new_body = '''if (!profile?.tenant_id || !profile?.id) {
        throw new Error("User profile not found");
      }
      return verifyGradesApi(gradeIds);'''
        c = c[:block_start] + new_body + c[block_end:]

wf(fp, c)
r = cs(c)
results[fp] = r
print(f'{fp}: {r} refs')

# === File 6: DepartmentCourses.tsx ===
fp = 'src/pages/hod/DepartmentCourses.tsx'
c = rf(fp)
c = rsi(c)
c = c.replace(
    'import { useAuth } from "@/contexts/AuthContext";',
    'import { useAuth } from "@/contexts/AuthContext";\nimport { fetchDepartmentCoursesDetailed, fetchDepartmentStaffAssignments } from "@/lib/api/hod";'
)
# Replace courses queryFn body
idx = c.find('if (!department?.id || !profile?.tenant_id) return [];\n')
if idx > 0:
    # Find the end of this query block (ends with "return data || [];")
    end = c.find('return data || [];', idx)
    if end > 0:
        end += len('return data || [];')
        c = c[:idx] + 'if (!department?.id || !profile?.tenant_id) return [];\n      return fetchDepartmentCoursesDetailed(department.id);' + c[end:]

# Replace staff queryFn body
idx = c.find('if (!department?.id || !profile?.tenant_id || !courses) return [];')
if idx > 0:
    # Find the block end 
    end = c.find('courses: Array.from(t.courses),', idx)
    if end > 0:
        end = c.find('}));', end) + len('}));')
        c = c[:idx] + 'if (!department?.id || !profile?.tenant_id || !courses) return [];\n      return fetchDepartmentStaffAssignments(department.id);' + c[end:]

wf(fp, c)
r = cs(c)
results[fp] = r
print(f'{fp}: {r} refs')

# === File 7: DepartmentStaff.tsx ===
fp = 'src/pages/hod/DepartmentStaff.tsx'
c = rf(fp)
c = rsi(c)
c = c.replace(
    'import { useQuery } from "@tanstack/react-query";',
    'import { useQuery } from "@tanstack/react-query";\nimport { fetchDepartmentStaffMembers } from "@/lib/api/hod";'
)
idx = c.find('if (!department?.id) return [];\n')
if idx > 0:
    end = c.find('return data || [];', idx)
    if end > 0:
        end += len('return data || [];')
        c = c[:idx] + 'if (!department?.id) return [];\n      return fetchDepartmentStaffMembers(department.id);' + c[end:]
wf(fp, c)
r = cs(c)
results[fp] = r
print(f'{fp}: {r} refs')

# === File 8: AssessmentDetail.tsx ===
fp = 'src/pages/grades/AssessmentDetail.tsx'
c = rf(fp)
c = rsi(c)
c = c.replace(
    'import { useQuery } from "@tanstack/react-query";',
    'import { useQuery } from "@tanstack/react-query";\nimport { fetchAssessmentWithRelations, fetchAssessmentGradeScores } from "@/lib/api/grades";'
)
# Replace assessment queryFn
idx = c.find('if (!id) throw new Error("No assessment ID");')
if idx > 0:
    end = c.find('return data;', idx)
    if end > 0:
        end += len('return data;')
        c = c[:idx] + 'if (!id) throw new Error("No assessment ID");\n      return fetchAssessmentWithRelations(id);' + c[end:]

# Replace grade stats queryFn 
old_stats = 'if (!id) return null;\n\n      const { data: grades, error } = await supabase'
idx = c.find(old_stats)
if idx > 0:
    end = c.find('totalGrades,\n      };', idx)
    if end > 0:
        end += len('totalGrades,\n      };')
        new_block = '''if (!id) return null;

      const scores = await fetchAssessmentGradeScores(id);
      if (!scores || scores.length === 0) {
        return { average: 0, passRate: 0, totalGrades: 0 };
      }

      const totalGrades = scores.length;
      const totalScore = scores.reduce((sum, s) => sum + (s.score || 0), 0);
      const averageScore = totalScore / totalGrades;

      const passingMarks = assessment?.passing_marks || 0;
      const passedCount = scores.filter((s) => (s.score || 0) >= passingMarks).length;
      const passRate = (passedCount / totalGrades) * 100;

      return {
        average: Math.round(averageScore * 10) / 10,
        passRate: Math.round(passRate * 10) / 10,
        totalGrades,
      };'''
        c = c[:idx] + new_block + c[end:]
wf(fp, c)
r = cs(c)
results[fp] = r
print(f'{fp}: {r} refs')

# === File 9: StudentRankings.tsx ===
fp = 'src/pages/analytics/StudentRankings.tsx'
c = rf(fp)
c = c.replace(
    'import { backendApi } from "@/lib/backend-api";',
    'import { backendApi } from "@/lib/backend-api";\nimport { fetchStudentRankings } from "@/lib/api/grades";'
)
# Replace entire rankings queryFn - find the block
idx = c.find('const { data: { user } } = await supabase.auth.getUser();')
if idx > 0:
    # Find end of queryFn block - look for the closing of the map
    end = c.find('rank: index + 1,', idx)
    if end > 0:
        end = c.find('});', end)
        end = c.find('});', end + 3) # second });
        if end < 0:
            end = c.find('});\\n    },', idx)
        if end > 0:
            end += len('});')
            new_qfn = '''const classFilter = selectedClass !== "all" ? selectedClass : undefined;
      const subjectFilter = selectedSubject !== "all" ? selectedSubject : undefined;
      return fetchStudentRankings(classFilter, subjectFilter);'''
            c = c[:idx] + new_qfn + c[end:]
wf(fp, c)
r = cs(c)
results[fp] = r
print(f'{fp}: {r} refs')

# === File 10: StudentGrades.tsx ===
fp = 'src/pages/StudentGrades.tsx'
c = rf(fp)
c = rsi(c)
c = c.replace(
    'import { useQuery } from "@tanstack/react-query";',
    'import { useQuery } from "@tanstack/react-query";\nimport { fetchStudentByProfileId, fetchStudentGradeResults } from "@/lib/api/grades";'
)
# Replace student queryFn
old = '''const { data, error } = await supabase
        .from("students")
        .select("id")
        .eq("profile_id", profile?.id)
        .maybeSingle();

      if (error) throw error;
      if (!data) {'''
new = '''const data = await fetchStudentByProfileId(profile?.id as string);
      if (!data) {'''
c = c.replace(old, new)

# Replace grades queryFn
idx = c.find('if (!studentData?.id) return [];\n\n      const { data, error } = await supabase')
if idx > 0:
    end = c.find('return data || [];', idx)
    if end > 0:
        end += len('return data || [];')
        c = c[:idx] + 'if (!studentData?.id) return [];\n      return fetchStudentGradeResults(studentData.id);' + c[end:]
wf(fp, c)
r = cs(c)
results[fp] = r
print(f'{fp}: {r} refs')

# === File 11: AssessmentsTable.tsx ===
fp = 'src/components/assessments/AssessmentsTable.tsx'
c = rf(fp)
c = rsi(c)
c = c.replace(
    'import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";',
    'import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";\nimport { fetchAssessmentsWithRelations, deleteAssessment } from "@/lib/api/grades";'
)
# Replace assessments queryFn
idx = c.find('let query = supabase')
if idx > 0:
    end = c.find('return data;\n    },', idx)
    if end > 0:
        end += len('return data;')
        c = c[:idx] + 'return fetchAssessmentsWithRelations(searchQuery?.trim() || undefined);' + c[end:]

# Replace delete mutationFn
old_del = '''const { error } = await supabase
        .from("assessments")
        .delete()
        .eq("id", id);
      if (error) throw error;'''
c = c.replace(old_del, 'await deleteAssessment(id);')

wf(fp, c)
r = cs(c)
results[fp] = r
print(f'{fp}: {r} refs')

# === File 12: AssessmentStats.tsx ===
fp = 'src/components/assessments/AssessmentStats.tsx'
c = rf(fp)
c = rsi(c)
c = c.replace(
    'import { useQuery } from "@tanstack/react-query";',
    'import { useQuery } from "@tanstack/react-query";\nimport { fetchAssessmentWorkflowStats } from "@/lib/api/grades";'
)
# Replace stats queryFn
idx = c.find('const { data: assessments } = await supabase')
if idx > 0:
    end = c.find('return { total, completed, pending, inReview };', idx)
    if end > 0:
        end += len('return { total, completed, pending, inReview };')
        c = c[:idx] + 'return fetchAssessmentWorkflowStats();' + c[end:]
wf(fp, c)
r = cs(c)
results[fp] = r
print(f'{fp}: {r} refs')

# === File 13: GradesTable.tsx ===
fp = 'src/components/assessments/GradesTable.tsx'
c = rf(fp)
c = rsi(c)
c = c.replace(
    'import { useQuery } from "@tanstack/react-query";',
    'import { useQuery } from "@tanstack/react-query";\nimport { fetchGradesWithRelations } from "@/lib/api/grades";'
)
# Replace grades queryFn
idx = c.find('const query = supabase')
if idx > 0:
    end = c.find('return data;\n    },', idx)
    if end > 0:
        end += len('return data;')
        c = c[:idx] + 'const data = await fetchGradesWithRelations(searchQuery?.trim() || undefined);\n      return data as unknown as GradeWithDetails[];' + c[end:]
wf(fp, c)
r = cs(c)
results[fp] = r
print(f'{fp}: {r} refs')

# === File 14: GradeScaleSettings.tsx ===
fp = 'src/components/grades/GradeScaleSettings.tsx'
c = rf(fp)
c = rsi(c)
c = c.replace(
    'import { useAuth } from "@/contexts/AuthContext";',
    'import { useAuth } from "@/contexts/AuthContext";\nimport { saveGradeScaleSettings } from "@/lib/api/grades";'
)
# Replace save handler body
idx = c.find('// Delete existing scale and insert new one')
if idx > 0:
    end = c.find('toast.success("Grade scale saved successfully");', idx)
    if end > 0:
        new_save = '''await saveGradeScaleSettings(
        gradeScale.map(item => ({
          grade: item.grade,
          min_score: item.minScore,
          max_score: item.maxScore,
          points: item.points,
          description: item.description,
          is_active: true,
        }))
      );
      
      '''
        c = c[:idx] + new_save + c[end:]
wf(fp, c)
r = cs(c)
results[fp] = r
print(f'{fp}: {r} refs')
