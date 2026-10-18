export interface EmailInvocationResult {
  data: unknown;
  error: unknown;
}

export type InvoiceEmailResponse =
  | {
    status: 200;
    body: { success: true; message: string };
  }
  | {
    status: 502;
    body: { success: false; error: string };
  };

export function classifyInvoiceEmailDelivery(
  result: EmailInvocationResult,
): InvoiceEmailResponse {
  const data = result.data;
  const deliveryConfirmed = result.error == null &&
    typeof data === "object" &&
    data !== null &&
    "success" in data &&
    data.success === true &&
    (!("simulation" in data) || data.simulation !== true);

  if (deliveryConfirmed) {
    return {
      status: 200,
      body: { success: true, message: "Invoice sent to email" },
    };
  }

  return {
    status: 502,
    body: { success: false, error: "Failed to send invoice email" },
  };
}
