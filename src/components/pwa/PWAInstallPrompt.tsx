/**
 * PWA Install Prompt Component
 * Prompts users to install the app
 */

import { X, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { usePWAInstall } from "@/hooks/usePWAInstall";
import { useState } from "react";

export function PWAInstallPrompt() {
  const { canInstall, promptInstall } = usePWAInstall();
  const [dismissed, setDismissed] = useState(false);

  if (!canInstall || dismissed) {
    return null;
  }

  return (
    <Card className="fixed bottom-4 left-4 right-4 md:left-auto md:w-96 z-50 shadow-lg">
      <CardContent className="p-4">
        <div className="flex items-start justify-between mb-2">
          <div className="flex items-center space-x-2">
            <Download className="h-5 w-5 text-primary" />
            <h3 className="font-semibold">Install App</h3>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setDismissed(true)}
            aria-label="Dismiss"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
        <p className="text-sm text-muted-foreground mb-4">
          Install our app for faster access and offline capabilities
        </p>
        <div className="flex space-x-2">
          <Button onClick={promptInstall} className="flex-1">
            Install Now
          </Button>
          <Button
            variant="outline"
            onClick={() => setDismissed(true)}
            className="flex-1"
          >
            Not Now
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
