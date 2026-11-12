import { render, RenderOptions, type RenderResult } from "@testing-library/react";
import type { ReactElement } from "react";

import { AllTheProviders } from "./test-providers";

const customRender = (
  ui: ReactElement,
  options?: Omit<RenderOptions, "wrapper">
): RenderResult => render(ui, { wrapper: AllTheProviders, ...options });


// eslint-disable-next-line react-refresh/only-export-components
export * from "@testing-library/react";
export { customRender as renderWithProviders };
