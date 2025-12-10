/**
 * Messaging routes for parent-teacher conversations
 */

import { Route } from "react-router-dom";
import { lazy } from "react";
import { RBACRoute } from "@/components/RBACRoute";

const ConversationsPage = lazy(
  () => import("@/pages/messaging/ConversationsPage")
);

export const messagingRoutes = (
  <>
    <Route
      path="/messaging/conversations"
      element={
        <RBACRoute path="/messaging/conversations">
          <ConversationsPage />
        </RBACRoute>
      }
    />
    <Route
      path="/teacher/messages"
      element={
        <RBACRoute path="/teacher/messages">
          <ConversationsPage />
        </RBACRoute>
      }
    />
  </>
);
