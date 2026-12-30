export interface HeaderFixture {
  url: string;
  close(): Promise<void>;
}

/** Loopback fixture API implemented by selfhost-header-fixture.mjs. */
export function startHeaderFixture(host: string): Promise<HeaderFixture>;
