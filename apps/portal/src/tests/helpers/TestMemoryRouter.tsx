import { createElement, type ComponentType, type ReactNode } from 'react';
import {
  MemoryRouter as RouterMemoryRouter,
  type MemoryRouterProps,
} from 'react-router-dom';

type TestMemoryRouterProps = Omit<MemoryRouterProps, 'children'> & {
  children?: ReactNode;
};

// react-router's installed declarations resolve a second React element type.
// Keep that dependency mismatch at one test-only boundary instead of casting
// every suite or weakening the application compiler.
const CompatibleMemoryRouter = RouterMemoryRouter as unknown as ComponentType<TestMemoryRouterProps>;

export function TestMemoryRouter(props: TestMemoryRouterProps) {
  return createElement(CompatibleMemoryRouter, props);
}
