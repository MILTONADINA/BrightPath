import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ role: "principal", get: vi.fn(), post: vi.fn() }));

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ hasRole: (role: string) => role === mocks.role }),
}));
vi.mock("@/lib/backend-api", () => ({ backendApi: { get: mocks.get, post: mocks.post } }));
vi.mock("@/lib/api/backendApi", () => ({ backendApi: { get: mocks.get, post: mocks.post } }));
vi.mock("@/components/ui/dialog", () => ({
  Dialog: ({ children, open }: any) => open ? <div>{children}</div> : null,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <h2>{children}</h2>,
  DialogDescription: ({ children }: any) => <p>{children}</p>,
}));
vi.mock("@/components/ui/form", () => ({
  Form: ({ children }: any) => <div>{children}</div>,
  FormField: ({ render, name }: any) => render({ field: { name, value: "", onChange: vi.fn() } }),
  FormItem: ({ children }: any) => <div>{children}</div>,
  FormLabel: ({ children }: any) => <label>{children}</label>,
  FormControl: ({ children }: any) => <div>{children}</div>,
  FormMessage: () => null,
}));
vi.mock("@/components/ui/select", () => ({
  Select: ({ children }: any) => <div>{children}</div>, SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children }: any) => <span>{children}</span>, SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: () => null,
}));
vi.mock("@/components/ui/input", () => ({ Input: (props: any) => <input {...props} /> }));
vi.mock("@/components/ui/button", () => ({ Button: ({ children, ...props }: any) => <button {...props}>{children}</button> }));

import { CreateCourseDialog } from "@/components/courses/CreateCourseDialog";

function renderDialog() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><CreateCourseDialog open onOpenChange={vi.fn()} /></QueryClientProvider>);
}

describe("W002 course create authority", () => {
  beforeEach(() => {
    mocks.role = "principal";
    mocks.get.mockReset().mockResolvedValue({
      data: {
        data: [{ id: "w002-program", program_name: "W002 Program" }],
        meta: { total: 1, page: 1, limit: 100, hasMore: false },
      },
    });
    mocks.post.mockReset();
  });

  it("regression: a principal is not offered a submission to the admin-only endpoint", () => {
    renderDialog();
    expect(screen.getByText("Course changes unavailable")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Create Course" })).not.toBeInTheDocument();
    expect(mocks.post).not.toHaveBeenCalled();
  });

  it("preservation: an administrator keeps the complete create form", async () => {
    mocks.role = "admin";
    renderDialog();
    expect(screen.getByRole("button", { name: "Create Course" })).toBeInTheDocument();
    expect(await screen.findByText("W002 Program")).toBeInTheDocument();
    expect(screen.getByText("Course Code")).toBeInTheDocument();
  });
});
