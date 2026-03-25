import 'package:test/test.dart';
import 'package:brightpath_api/brightpath_api.dart';


/// tests for EntitlementsApi
void main() {
  final instance = BrightpathApi().getEntitlementsApi();

  group(EntitlementsApi, () {
    // Cancel tenant subscription at period end
    //
    //Future entitlementsControllerCancelSubscription() async
    test('test entitlementsControllerCancelSubscription', () async {
      // TODO
    });

    // Check if quota is available for a counter
    //
    //Future entitlementsControllerCheckQuota(String counterKey, String increment) async
    test('test entitlementsControllerCheckQuota', () async {
      // TODO
    });

    // Get all active plans from catalog
    //
    //Future entitlementsControllerGetActivePlans() async
    test('test entitlementsControllerGetActivePlans', () async {
      // TODO
    });

    // Get current usage for a counter
    //
    //Future entitlementsControllerGetCurrentUsage(String counterKey) async
    test('test entitlementsControllerGetCurrentUsage', () async {
      // TODO
    });

    // Get entitlements for a specific tenant
    //
    //Future entitlementsControllerGetEntitlementsForTenant(String tenantId) async
    test('test entitlementsControllerGetEntitlementsForTenant', () async {
      // TODO
    });

    // Get features for a specific plan
    //
    //Future entitlementsControllerGetPlanFeatures(String planId) async
    test('test entitlementsControllerGetPlanFeatures', () async {
      // TODO
    });

    // Get all entitlements for the current tenant
    //
    //Future entitlementsControllerGetTenantEntitlements() async
    test('test entitlementsControllerGetTenantEntitlements', () async {
      // TODO
    });

    // Get current tenant subscription
    //
    //Future entitlementsControllerGetTenantSubscription() async
    test('test entitlementsControllerGetTenantSubscription', () async {
      // TODO
    });

    // Increment a usage counter
    //
    //Future entitlementsControllerIncrementUsage() async
    test('test entitlementsControllerIncrementUsage', () async {
      // TODO
    });

    // Log an entitlement denial
    //
    //Future entitlementsControllerLogDenial() async
    test('test entitlementsControllerLogDenial', () async {
      // TODO
    });

    // Subscribe tenant to a plan
    //
    //Future entitlementsControllerSubscribeToPlan() async
    test('test entitlementsControllerSubscribeToPlan', () async {
      // TODO
    });

  });
}
