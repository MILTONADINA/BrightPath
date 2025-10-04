# Build Cop Fix Progress - Systematic File-by-File

## Status: IN PROGRESS (3/22 files fixed)

### CRITICAL: `.single()` → `.maybeSingle()` Fixes

**✅ COMPLETED (3/22 files):**
1. ✅ src/hooks/useAcademicData.ts - 10 instances fixed
2. ✅ src/hooks/useAttendance.ts - 2 instances fixed  
3. ✅ src/hooks/useCommunication.ts - 1 instance fixed

**⏳ REMAINING (19/22 files):**
4. ⏳ src/hooks/useCountryPreset.ts - 1 instance
5. ⏳ src/hooks/useEnrollments.ts - 2 instances (ALREADY FIXED BEFORE)
6. ⏳ src/hooks/useFeatureFlags.ts - 1 instance
7. ⏳ src/hooks/useFees.ts - 6 instances
8. ⏳ src/hooks/useGradeVerification.ts - 4 instances
9. ⏳ src/hooks/useGrades.ts - 5 instances
10. ⏳ src/hooks/useImport.ts - 1 instance
11. ⏳ src/hooks/useLibrary.ts - 6 instances
12. ⏳ src/hooks/useMpesa.ts - 1 instance
13. ⏳ src/hooks/useOrganizationBillingContact.ts - 1 instance
14. ⏳ src/hooks/usePaymentReminders.ts - 2 instances
15. ⏳ src/hooks/usePrincipalTransfer.ts - 2 instances
16. ⏳ src/hooks/useSecuritySettings.ts - 1 instance
17. ⏳ src/hooks/useStaff.ts - 3 instances
18. ⏳ src/hooks/useStudents.ts - 1 instance
19. ⏳ src/hooks/useSubscriptionBilling.ts - 1 instance
20. ⏳ src/hooks/useTenants.ts - 2 instances
21. ⏳ src/hooks/useTimetable.ts - 3 instances
22. ⏳ src/hooks/useValidation.ts - 2 instances

**Total:** 58 instances across 22 files

## Next Steps (Continue File-by-File)

Continue with file #4 alphabetically: **useCountryPreset.ts**

Each file fix pattern:
```typescript
// BEFORE (crashes if no data)
.single()

// AFTER (safe with null guard)
.maybeSingle()
if (!result) throw new Error("Resource not found")
```

## Remaining Work After `.single()` Fixes

1. Fix all `any` types (681 instances across 256 files)
2. Remove hard-coded values (move to config)
3. Add missing error types
4. Fix accessibility issues
5. Add comprehensive tests

## Note on Configuration Files

- package.json, tsconfig.json, tsconfig.app.json are **READ-ONLY**
- Working within existing constraints
- Can't add npm scripts or enable strict TypeScript mode
- Must fix code to be production-ready as-is
