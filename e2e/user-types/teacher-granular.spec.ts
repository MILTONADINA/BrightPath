import { test, expect } from "@playwright/test";
import { authenticateUser, TEST_USERS } from "../helpers/auth";
import { waitForDataLoad } from "../helpers/test-data";

test.describe("Teacher Granular Workflows", () => {
  test.beforeEach(async ({ page }) => {
    // 1. Authenticate as Teacher
    await authenticateUser(page, TEST_USERS.teacher);
    
    // 2. Navigate to teacher home explicitly
    await page.goto('/teacher/home', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: 'Teacher Dashboard'
    });
  });

  // --- 1. My Classes ---
  test("should view assigned classes and navigate to details", async ({ page }) => {
    // Navigate to My Classes
    await page.goto("/teacher/my-classes", { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /My Classes|Classes/i
    });
    
    // Strict check - must have heading
    await expect(page.getByRole('heading', { name: /My Classes|Classes/i }).first()).toBeVisible({ timeout: 10000 });

    // Check for classes - must have either classes or empty state
    const classCard = page.locator(".class-card, [data-testid='class-card'], [class*='card'], [role='button'], a[href*='class']").first();
    const emptyState = page.getByText(/no classes|no classes assigned/i);
    
    const hasClasses = await classCard.isVisible({ timeout: 5000 }).catch(() => false);
    const hasEmptyState = await emptyState.isVisible({ timeout: 5000 }).catch(() => false);
    
    // One must be true - strict check
    expect(hasClasses || hasEmptyState).toBe(true);
    
    if (hasClasses) {
       const initialUrl = page.url();
       await classCard.click();
       await page.waitForTimeout(2000);
       
       // Strict check - URL must change OR dialog must open
       const newUrl = page.url();
       const urlChanged = newUrl !== initialUrl;
       const urlContainsClass = newUrl.includes("/teacher/classes/") || newUrl.includes("/teacher/my-classes");
       const hasDialog = await page.getByRole("dialog").isVisible({ timeout: 3000 }).catch(() => false);
       
       // Must have either URL change to class route OR dialog opened
       expect((urlChanged && urlContainsClass) || hasDialog).toBe(true);
    } else {
        // Must show empty state explicitly
        await expect(emptyState.first()).toBeVisible();
    }
  });

  // --- 2. Attendance ---
  test("should mark attendance for a class", async ({ page }) => {
    // Direct navigation to attendance page
    await page.goto("/teacher/attendance", { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: 'Attendance'
    });
    
    // Strict check - must have attendance heading
    await expect(page.getByRole('heading', { name: 'Attendance', exact: true }).first()).toBeVisible({ timeout: 10000 });

    // Select a class if dropdown exists
    const classSelector = page.getByRole("combobox", { name: /Select Class/i }).first();
    const hasSelector = await classSelector.isVisible({ timeout: 5000 }).catch(() => false);
    
    if (hasSelector) {
        await classSelector.click();
        await page.waitForTimeout(500);
        await page.keyboard.press("ArrowDown");
        await page.waitForTimeout(500);
        await page.keyboard.press("Enter");
        await page.waitForTimeout(1000);
    }

    // Look for a "Mark Attendance" button or list of students
    const markButton = page.getByRole("button", { name: /Mark|Save/i }).first();
    const studentRow = page.locator("tr, [data-testid='student-row'], [role='row']").first();
    const hasStudentRow = await studentRow.isVisible({ timeout: 5000 }).catch(() => false);
    
    if (hasStudentRow) {
        // Toggle a status (Present/Absent)
        const statusToggle = studentRow.locator("input[type='checkbox'], button[role='switch'], input[type='radio']").first();
        const hasToggle = await statusToggle.isVisible({ timeout: 3000 }).catch(() => false);
        if (hasToggle) {
            await statusToggle.click();
            await page.waitForTimeout(500);
        }

        // Save if button is visible
        const hasMarkButton = await markButton.isVisible({ timeout: 3000 }).catch(() => false);
        if (hasMarkButton) {
            await markButton.click();
            await page.waitForTimeout(1000);
            // Strict check - must show success message
            await expect(page.getByText(/success|saved|attendance recorded/i)).toBeVisible({ timeout: 5000 });
        }
    } else {
        // Must show empty state or no students message
        const emptyState = page.getByText(/no students|no class selected/i);
        await expect(emptyState.first()).toBeVisible({ timeout: 5000 });
    }
  });

  // --- 3. Assessments & Grade Entry ---
  test("should create assessment and enter grades", async ({ page }) => {
    await page.goto("/teacher/assessments", { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Assessments|Grading/i
    });
    
    // Check for "New Assessment" button
    const newAssessmentBtn = page.getByRole("button", { name: /New Assessment|Create/i }).first();
    const hasNewBtn = await newAssessmentBtn.isVisible({ timeout: 5000 }).catch(() => false);
    
    if (hasNewBtn) {
        await newAssessmentBtn.click();
        await page.waitForTimeout(1000);
        
        // Dialog must open
        await expect(page.getByRole('dialog')).toBeVisible({ timeout: 3000 });
        
        // Fill form - strict checks
        const titleInput = page.getByLabel(/Title|Name/i).first();
        await expect(titleInput).toBeVisible({ timeout: 3000 });
        await titleInput.fill("E2E Test Quiz");
        
        const scoreInput = page.getByLabel(/Max Score|Total/i).first();
        await expect(scoreInput).toBeVisible({ timeout: 3000 });
        await scoreInput.fill("100");
        
        // Submit
        const submitBtn = page.getByRole("button", { name: /Create|Save/i }).first();
        await expect(submitBtn).toBeVisible({ timeout: 3000 });
        await submitBtn.click();
        await page.waitForTimeout(2000);
        
        // Strict check - assessment must appear or success message shown
        const hasQuiz = await page.getByText("E2E Test Quiz").isVisible({ timeout: 5000 }).catch(() => false);
        const hasSuccess = await page.getByText(/success|created|assessment created/i).isVisible({ timeout: 5000 }).catch(() => false);
        expect(hasQuiz || hasSuccess).toBe(true);
    }

    // Grade Entry - navigate to grade entry page
    await page.goto("/teacher/grade-entry", { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: 'Grade Entry'
    });
    
    const gradeInput = page.locator("input[type='number']").first();
    const hasGradeInput = await gradeInput.isVisible({ timeout: 5000 }).catch(() => false);
    if (hasGradeInput) {
        await gradeInput.fill("85");
        await page.waitForTimeout(500);
        await page.keyboard.press("Enter");
        await page.waitForTimeout(1000);
        // Strict check - must show save indicator
        await expect(page.getByText(/Saved|Updated|Grade saved/i)).toBeVisible({ timeout: 5000 });
    }
  });

  // --- 4. Materials ---
  test("should upload or manage materials", async ({ page }) => {
    await page.goto("/teacher/materials", { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Materials|Resources/i
    });
    
    // Strict check - must have heading
    await expect(page.getByRole('heading', { name: /Materials|Resources/i }).first()).toBeVisible({ timeout: 10000 });

    const uploadBtn = page.getByRole("button", { name: /Upload|Add Material/i }).first();
    const hasUploadBtn = await uploadBtn.isVisible({ timeout: 5000 }).catch(() => false);
    
    if (hasUploadBtn) {
        await uploadBtn.click();
        await page.waitForTimeout(1000);
        // Strict check - dialog must open
        await expect(page.getByRole("dialog")).toBeVisible({ timeout: 3000 });
        // Must have upload text or form
        await expect(page.getByText(/Upload|Add Material/i)).toBeVisible({ timeout: 3000 });
    } else {
        // Must show empty state or no materials message
        const emptyState = page.getByText(/no materials|no resources/i);
        await expect(emptyState.first()).toBeVisible({ timeout: 5000 });
    }
  });

  // --- 5. Timetable ---
  test("should view timetable", async ({ page }) => {
    await page.goto("/teacher/timetable", { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Timetable|Schedule/i
    });
    
    // Strict check - must have heading
    await expect(page.getByRole('heading', { name: /Timetable|Schedule/i }).first()).toBeVisible({ timeout: 10000 });

    // Verify grid structure - must have either table or grid
    const timetableGrid = page.locator(".timetable-grid, table, [role='table']").first();
    const hasGrid = await timetableGrid.isVisible({ timeout: 5000 }).catch(() => false);
    
    // Check for timetable content - must have either grid or period text
    const hasPeriod = await page.getByText(/Period|Lesson|Class/i).first().isVisible({ timeout: 5000 }).catch(() => false);
    
    // One must be visible - strict check
    expect(hasGrid || hasPeriod).toBe(true);
    
    if (hasGrid) {
      await expect(timetableGrid).toBeVisible();
    }
    if (hasPeriod) {
      await expect(page.getByText(/Period|Lesson|Class/i).first()).toBeVisible();
    }
  });

  // --- 6. Analytics ---
  test("should view teacher analytics", async ({ page }) => {
    await page.goto("/teacher/analytics", { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Analytics|Performance/i
    });
    
    // Must have either charts or metrics - strict check
    const chart = page.locator("canvas, svg").first();
    const hasChart = await chart.isVisible({ timeout: 5000 }).catch(() => false);
    
    const hasMetrics = await page.getByText(/Performance|Average|Attendance/i).first().isVisible({ timeout: 5000 }).catch(() => false);
    
    // One must be visible - strict check
    expect(hasChart || hasMetrics).toBe(true);
    
    if (hasChart) {
      await expect(chart).toBeVisible();
    }
    if (hasMetrics) {
      await expect(page.getByText(/Performance|Average|Attendance/i).first()).toBeVisible();
    }
  });
});
