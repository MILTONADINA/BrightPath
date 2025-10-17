/**
 * Finance and payment routes
 */

import { Route } from "react-router-dom";
import { lazy } from "react";

const PaymentPlans = lazy(() => import("@/pages/PaymentPlans"));
const HouseholdsPage = lazy(() => import("@/pages/HouseholdsPage"));

export const financeRoutes = (
  <>
    <Route path="/finance/payment-plans" element={<PaymentPlans />} />
    <Route path="/finance/households" element={<HouseholdsPage />} />
  </>
);
