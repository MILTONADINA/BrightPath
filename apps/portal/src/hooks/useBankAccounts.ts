import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import * as financialApi from "@/lib/api/financial";

export type { BankAccount } from "@/lib/api/financial";

export function useBankAccounts() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["bank-accounts", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      return financialApi.fetchBankAccounts();
    },
    enabled: !!profile?.tenant_id,
  });
}
