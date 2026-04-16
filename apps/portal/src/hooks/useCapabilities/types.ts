/**
 * Capabilities types
 */

export interface Capability {
  route?: string;
  feature?: string;
  action?: string;
}

export interface RoleCapabilities {
  routes: string[];
  features: string[];
  actions: string[];
}
