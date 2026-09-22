import { useEffect, useState } from "react";
import {
  getBulkImportOrganizations,
} from "@/lib/api/imports";

type BulkImportOrganizationOption = { id: string; name: string };

export function useImportOrganizationScope() {
  const [organizationId, setOrganizationId] = useState("");
  const [organizationOptions, setOrganizationOptions] = useState<
    BulkImportOrganizationOption[]
  >([]);
  const [organizationOptionsError, setOrganizationOptionsError] = useState<
    string | null
  >(null);
  const [organizationOptionsLoaded, setOrganizationOptionsLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    void getBulkImportOrganizations()
      .then((result) => {
        if (!active) return;
        setOrganizationOptions(result.organizations);
        if (result.organizations.length === 1) {
          setOrganizationId(result.organizations[0].id);
        }
        setOrganizationOptionsError(
          result.hasMore
            ? "Too many organizations to list safely; narrow your role scope before importing."
            : null,
        );
      })
      .catch((error: unknown) => {
        if (!active) return;
        setOrganizationOptionsError(
          error instanceof Error
            ? error.message
            : "Unable to load import organizations",
        );
      })
      .finally(() => {
        if (active) setOrganizationOptionsLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  return {
    organizationId,
    setOrganizationId,
    organizationOptions,
    organizationOptionsError,
    organizationSelectionError: !organizationOptionsLoaded
      ? "Organization scope is still loading."
      : organizationOptionsError ??
        (organizationOptions.length === 0
          ? "No active organization is available for this import."
          : organizationOptions.length > 1 && !organizationId
        ? "Select where these imported records belong."
        : null),
  };
}
