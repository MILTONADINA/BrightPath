/**
 * Breadcrumb Component
 * Migrated to Chakra UI v2
 * Blueprint Compliance: Chakra UI (Line 47)
 */

import {
    Breadcrumb as ChakraBreadcrumb,
    BreadcrumbItem,
    BreadcrumbLink
} from "@chakra-ui/react";
import * as React from "react";

export const Breadcrumb = ChakraBreadcrumb;
export { BreadcrumbItem, BreadcrumbLink };

// Aliases for compatibility
export const BreadcrumbList = ChakraBreadcrumb;
export const BreadcrumbPage = BreadcrumbLink;
export const BreadcrumbCurrentLink = BreadcrumbLink;
export const BreadcrumbSeparator = ({ children }: { children?: React.ReactNode }) => <span>{children || "/"}</span>;
