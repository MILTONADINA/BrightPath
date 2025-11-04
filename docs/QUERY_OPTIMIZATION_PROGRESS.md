# Database Query Optimization Progress

**Started:** 2025-11-04
**Target:** Replace all SELECT * queries with explicit column lists
**Estimated Total:** ~747 queries across ~100 files

## Progress Summary

- ✅ **Column Constants Created:** `src/lib/constants/db-columns.ts` (30 tables defined)
- 🔄 **Hooks:** 57 queries in 39 files (0% complete)
- 🔄 **Components:** TBD queries in TBD files
- 🔄 **Pages:** TBD queries in TBD files
- 🔄 **Tests:** TBD queries (skipped - test environment)

## File-by-File Tracking

### High Priority Files (Most Impact)

#### Hooks (39 files, 57 queries)
- [ ] `useDepartmentStats.ts` - 4 queries ⚠️ **CRITICAL**
- [ ] `useCommunicationPermissions.ts` - 3 queries ⚠️ **HIGH**
- [ ] `useTimetable.ts` - 3 queries ⚠️ **HIGH**
- [ ] `useWebhooks.ts` - 2 queries
- [ ] `useSubscriptionManagement.ts` - 2 queries
- [ ] `usePlanGating.ts` - 2 queries
- [ ] `usePaymentGateways.ts` - 2 queries
- [ ] `useOnboardingStatus.ts` - 2 queries
- [ ] `useOnboardingState.ts` - 2 queries
- [ ] `useMessaging.ts` - 2 queries
- [ ] `useLocale.ts` - 2 queries
- [ ] `useCommunicationTemplates.ts` - 2 queries
- [ ] `useAutomationWorkflows.ts` - 2 queries
- [ ] `useAcademicData.ts` - 2 queries
- [ ] `useUserSessions.ts` - 1 query
- [ ] `useTranslations.ts` - 1 query
- [ ] `useTenantFeatureFlags.ts` - 1 query
- [ ] `useSystemNotifications.ts` - 1 query
- [ ] `useSystemHealth.ts` - 1 query
- [ ] `useStaff.ts` - 1 query
- [ ] `useSharedResources.ts` - 1 query
- [ ] `useSecurityEvents.ts` - 1 query
- [ ] `useRoleHierarchy.ts` - 1 query
- [ ] `useReportTemplates.ts` - 1 query
- [ ] `usePerformanceMetrics.ts` - 1 query
- [ ] `usePaymentPlans.ts` - 1 query
- [ ] `useOfflinePacks.ts` - 1 query
- [ ] `useNotifications.ts` - 1 query
- [ ] `useMFASettings.ts` - 1 query
- [ ] `useHouseholds.ts` - 1 query
- [ ] `useHODDepartment.ts` - 1 query
- [ ] `useFees.ts` - 1 query
- [ ] `useErrorLogs.ts` - 1 query
- [ ] `useDepartmentPresets.ts` - 1 query
- [ ] `useCalendarEvents.ts` - 1 query
- [ ] `useBroadcastLogs.ts` - 1 query
- [ ] `useBatchOperations.ts` - 1 query
- [ ] `useAuditLogs.ts` - 1 query
- [ ] `useAnalytics.ts` - 1 query

### Medium Priority

#### Components
- [ ] TBD - Need to scan all component files

#### Pages
- [ ] TBD - Need to scan all page files

### Low Priority

#### Test Files
- Skipped - Test environment doesn't need production optimization

## Implementation Pattern

### Before:
```typescript
const { data: students } = await supabase
  .from('students')
  .select('*')
  .eq('class_id', classId);
```

### After:
```typescript
import { STUDENT_COLUMNS, getColumns } from '@/lib/constants/db-columns';

const { data: students } = await supabase
  .from('students')
  .select(getColumns(STUDENT_COLUMNS))
  .eq('class_id', classId)
  .limit(1000); // Add default limit if no pagination
```

## Estimated Effort

- **Per File Average:** 15-30 minutes (import constants, replace queries, test)
- **Total Estimated Time:** 40-80 hours (5-10 days of focused work)
- **Recommended Approach:** 2-3 weeks part-time, 10-15 files per day

## Next Steps

1. ✅ Create column constants (DONE)
2. 🔄 Fix high-priority hooks (useDepartmentStats, useCommunicationPermissions, useTimetable)
3. 🔄 Scan and catalog component queries
4. 🔄 Scan and catalog page queries
5. 🔄 Implement systematic replacement
6. 🔄 Add .limit() to all non-paginated queries
7. 🔄 Test each file after modification
8. 🔄 Run full test suite after major changes

## Risk Mitigation

- Each change is isolated to a single file
- Git allows easy rollback if queries break
- Type safety ensures column names are valid
- Performance improvement is gradual, not all-at-once
- Can pause and resume work without blocking other development

## Success Metrics

- [ ] Zero SELECT * in production code (excluding tests)
- [ ] All queries use explicit column lists
- [ ] All non-paginated queries have .limit()
- [ ] Performance improvement measurable (reduced data transfer)
- [ ] No regression in functionality (all tests pass)

