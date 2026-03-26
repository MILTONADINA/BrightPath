/**
 * Hook for step-up verification
 * Use for sensitive actions that require phone verification
 */

import { useState } from "react";

export function useStepUpVerification() {
  const [isVerifying, setIsVerifying] = useState(false);
  const [pendingAction, setPendingAction] = useState<{
    name: string;
    callback: () => void;
  } | null>(null);

  const requireVerification = (actionName: string, callback: () => void) => {
    setPendingAction({ name: actionName, callback });
    setIsVerifying(true);
  };

  const handleVerified = () => {
    if (pendingAction) {
      pendingAction.callback();
      setPendingAction(null);
    }
    setIsVerifying(false);
  };

  const handleCancel = () => {
    setPendingAction(null);
    setIsVerifying(false);
  };

  return {
    isVerifying,
    pendingAction,
    requireVerification,
    handleVerified,
    handleCancel,
  };
}
