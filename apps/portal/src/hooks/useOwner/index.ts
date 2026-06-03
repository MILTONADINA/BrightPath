/**
 * Owner hooks (barrel)
 */

export type {
    OwnerOrganization,
    OrganizationSchool,
    SchoolComparisonData,
    AggregatedReportData,
    SharedResourceData,
    OwnerOrgViaRoles,
    NetworkStats,
    NetworkSubscription,
    SchoolWithStats,
    NetworkMetrics,
    NetworkDashboardStats,
} from './organization-analytics';

export {
    useOwnerOrganization,
    useOrganizationSchools,
    useSchoolComparison,
    useAggregatedReport,
    useSharedResources,
    useOwnerOrgViaRoles,
    useNetworkStats,
    useNetworkSubscription,
    useSchoolsListWithStats,
    useNetworkMetrics,
    useNetworkDashboardStats,
} from './organization-analytics';

export type { SchoolWithPrincipal, AvailablePrincipal } from './principals';
export {
    useSchoolsWithPrincipals,
    useAvailablePrincipals,
    useAssignPrincipal,
    useInvitePrincipal,
} from './principals';

export type {
    SchoolDirectoryItem,
    SchoolFormData,
    TenantWithSchools,
    CreateInstitutionData,
} from './schools-institutions';
export {
    useSchoolsDirectoryList,
    useCreateSchool,
    useUpdateSchool,
    useSuspendSchool,
    useOwnerInstitutions,
    useCreateInstitution,
} from './schools-institutions';
