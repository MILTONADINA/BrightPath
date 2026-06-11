/**
 * i18n key-resolution regression (audit F-025).
 *
 * The shared ErrorState and the API error-message mapper looked up
 * 'common.*' / 'errors.*' keys that did not exist in the flat catalogs, so the
 * retry button rendered the literal "common.retry" and titles rendered
 * "errors.generic". The onboarding plan step and TVET logbooks page had the
 * same class of missing keys. These tests assert the real catalogs now resolve
 * every previously-broken key (would FAIL before the catalog fixes landed).
 */
import { describe, it, expect } from "vitest";
import enCommon from "@/i18n/languages/en/common.json";
import enOnboarding from "@/i18n/languages/en/onboarding.json";
import enPages from "@/i18n/languages/en/pages.json";

function resolve(catalog: Record<string, unknown>, path: string): unknown {
  return path.split(".").reduce<unknown>((node, seg) => {
    if (node && typeof node === "object" && seg in (node as object)) {
      return (node as Record<string, unknown>)[seg];
    }
    return undefined;
  }, catalog);
}

describe("i18n key resolution (F-025)", () => {
  it("resolves the shared ErrorState keys (common ns)", () => {
    const keys = [
      "common.retry",
      "common.back",
      "common.download",
      "common.login",
      "common.reconnect",
      "common.refresh",
      "common.resource",
      "errors.generic",
      "errors.genericMessage",
      "errors.technicalDetails",
      "errors.network.connectionProblem",
      "errors.network.connectionProblemMessage",
      "errors.notFound.title",
      "errors.notFound.message",
      "errors.permission.title",
      "errors.permission.message",
      "errors.validation.title",
      "errors.validation.multipleErrors",
      "errors.validation.fixAndRetry",
    ];
    for (const key of keys) {
      expect(typeof resolve(enCommon as Record<string, unknown>, key), key).toBe("string");
    }
  });

  it("resolves the API error-message mapper keys (common ns)", () => {
    const keys = [
      "errors.auth.incorrectCredentials",
      "errors.auth.sessionExpiredMessage",
      "errors.payment.timeout",
      "errors.payment.notConfiguredMessage",
      "errors.quota.smsLimit",
      "errors.file.invalidFormat",
      "errors.data.invoiceNotFound",
      "errors.data.studentNotFoundMessage",
      "errors.server.unavailable",
      "errors.rateLimit.tooManyRequests",
      "errors.storage.limitReached",
      "billing",
      "finance",
      "integrationsSettings",
      "integrations.configurationComingSoon",
    ];
    for (const key of keys) {
      expect(typeof resolve(enCommon as Record<string, unknown>, key), key).toBe("string");
    }
  });

  it("resolves the onboarding plan-selection keys (onboarding ns)", () => {
    const keys = [
      "plans_title",
      "plans_subtitle",
      "plans_error_title",
      "plans_error_desc",
      "plans_custom_title",
      "plans_custom_badge",
      "plans_flexible_pricing",
      "plans_feature_specific",
      "plans_feature_capacity",
      "plans_feature_scale",
      "organization",
      "school",
      "schools",
      "volume_pricing",
      "processing",
      "month_short",
      "more_features",
    ];
    for (const key of keys) {
      expect(typeof resolve(enOnboarding as Record<string, unknown>, key), key).toBe("string");
    }
  });

  it("resolves the TVET logbook keys (pages ns)", () => {
    expect(typeof resolve(enPages as Record<string, unknown>, "tvet.logbooks.title")).toBe("string");
    expect(typeof resolve(enPages as Record<string, unknown>, "tvet.logbooks.description")).toBe("string");
  });
});
