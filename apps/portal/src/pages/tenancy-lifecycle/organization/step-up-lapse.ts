/** FR-009e: how a screen behind the owner's gate reports a lapsed factor. */
import { createContext, useContext } from 'react';
import { refusalCode } from '../lifecycle-screen-shared';

export const StepUpLapseContext = createContext<(() => void) | null>(null);

/**
 * Returns a handler that sends the owner back to the confirmation when the
 * refusal is one a lapsed factor produces. Outside the gate, or outside BFF
 * sessions, it answers false and the screen shows its refusal as before.
 */
export function useStepUpLapse(): (error: unknown) => boolean {
  const lapse = useContext(StepUpLapseContext);
  return (error) => {
    const code = refusalCode(error);
    if (code !== 'LIFECYCLE.OPERATION.NOT_GRANTED' && code !== 'LIFECYCLE.STEP_UP.REQUIRED') return false;
    if (!lapse) return false;
    lapse();
    return true;
  };
}
