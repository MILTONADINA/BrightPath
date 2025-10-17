/**
 * Communication and messaging routes
 */

import { Route } from "react-router-dom";
import { lazy } from "react";

const Communication = lazy(() => import("@/pages/Communication"));
const CommunicationHub = lazy(() => import("@/pages/CommunicationHub"));
const BroadcastCenter = lazy(() => import("@/pages/BroadcastCenter"));
const MessagingCenter = lazy(() => import("@/pages/communication/MessagingCenter"));
const ConsentManagement = lazy(() => import("@/pages/ConsentManagement"));

export const communicationRoutes = (
  <>
    <Route path="/communication" element={<Communication />} />
    <Route path="/communication/hub" element={<CommunicationHub />} />
    <Route path="/communication/broadcast" element={<BroadcastCenter />} />
    <Route path="/communication/messaging" element={<MessagingCenter />} />
    <Route path="/communication/consent" element={<ConsentManagement />} />
  </>
);
