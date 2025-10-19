/**
 * Households Page
 * Full page for household management
 */

import { HouseholdManagement } from "@/components/finance/HouseholdManagement";

export default function HouseholdsPage() {
  return (
    <div className="container mx-auto px-6 sm:px-4 py-10 sm:py-8 max-w-7xl">
      <HouseholdManagement />
    </div>
  );
}
