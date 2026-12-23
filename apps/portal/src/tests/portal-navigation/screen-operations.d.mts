export interface ScreenCallSite {
  method: string;
  path: string;
  location: string;
}
export interface PublishedOperation {
  operation: string;
  method: string;
  path: string;
}
export function screenCallSites(root: string, file: string): ScreenCallSite[];
export function publishedOperations(root: string): PublishedOperation[];
export function screenOperations(root: string, file: string, published?: PublishedOperation[]): string[];
export function catalogueRequirements(root: string): (name: string) => string | null;
export function routeCapabilities(root: string): (name: string) => string[] | null;
export function roleCapabilities(root: string, role: string): string[];
