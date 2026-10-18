import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { registerPasskey, isWebAuthnSupported } from '@/lib/auth/passkey';
import { useToast } from '@/hooks/useToast';

export function useIdentityPasskey(onNext: () => void) {
  const [isSettingUpPasskey, setIsSettingUpPasskey] = useState(false);
  const { user, profile } = useAuth();
  const { toast } = useToast();
  const isPasskeySupported = isWebAuthnSupported();

  const setupPasskey = async () => {
    if (!isPasskeySupported) {
      toast({ title: 'Not Supported', description: 'Passkey authentication is not supported in this browser.', variant: 'destructive' });
      return;
    }
    if (!user || !profile) {
      toast({ title: 'Authentication Required', description: 'Please sign in before setting up a passkey', variant: 'destructive' });
      return;
    }
    setIsSettingUpPasskey(true);
    try {
      const name = profile.full_name || user.email || 'User';
      const result = await registerPasskey(user.id, name, name);
      if (!result.success) throw new Error(result.error || 'Failed to set up passkey');
      toast({ title: 'Passkey Set Up Successfully', description: 'You can now use biometric authentication to sign in' });
      onNext();
    } catch (error) {
      toast({ title: 'Error', description: error instanceof Error ? error.message : 'Failed to set up passkey', variant: 'destructive' });
    } finally {
      setIsSettingUpPasskey(false);
    }
  };
  return { setupPasskey, isSettingUpPasskey, isPasskeySupported };
}
