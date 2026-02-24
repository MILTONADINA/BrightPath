/**
 * useDeployments - Hook for fetching platform deployments
 * Used by platform admin to monitor release rollouts
 */
import { useQuery } from "@tanstack/react-query";
import { backendApi } from "@/lib/api/backend-api-client";

export interface DeploymentWave {
  name: string;
  progress: number;
  status: 'pending' | 'in_progress' | 'complete';
}

export interface Deployment {
  id: string;
  version: string;
  environment: 'production' | 'staging' | 'development';
  status: 'deployed' | 'superseded' | 'testing' | 'failed';
  deployed_at: string;
  waves: DeploymentWave[];
  release_notes: string;
}

async function fetchDeployments(): Promise<Deployment[]> {
  const { data } = await backendApi.get<Deployment[]>('/platform/deployments');
  return data;
}

/**
 * Fetch all deployments
 */
export function useDeployments() {
  return useQuery<Deployment[], Error>({
    queryKey: ["platform-deployments"],
    queryFn: fetchDeployments,
  });
}
