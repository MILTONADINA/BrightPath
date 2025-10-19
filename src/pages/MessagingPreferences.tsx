/**
 * Messaging Preferences Page
 * User-facing page for managing notification preferences
 */

import { MessageOptInSettings } from "@/components/messaging/MessageOptInSettings";

export default function MessagingPreferences() {
  return (
    <div className="container mx-auto px-6 sm:px-4 py-10 sm:py-8 max-w-4xl">
      <div className="mb-8 sm:mb-6">
        <h1 className="text-5xl sm:text-3xl font-bold">Notification Preferences</h1>
        <p className="text-xl sm:text-base text-muted-foreground mt-3 sm:mt-2">
          Control how you receive messages and notifications
        </p>
      </div>

      <MessageOptInSettings />
    </div>
  );
}
