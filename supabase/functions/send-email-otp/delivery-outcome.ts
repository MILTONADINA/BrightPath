import { deliveryFailureCertainty } from "../_shared/account-setup-delivery.ts";

export type OtpDeliveryOutcome = "delivered" | "definite_failure" | "in_doubt";

export async function classifyOtpDelivery(
  data: unknown,
  error: unknown,
): Promise<OtpDeliveryOutcome> {
  if (error) {
    return await deliveryFailureCertainty(error) === "definite"
      ? "definite_failure"
      : "in_doubt";
  }
  const acknowledgement = data as {
    success?: boolean;
    simulation?: boolean;
    in_doubt?: boolean;
  } | null;
  if (
    acknowledgement?.success === true && acknowledgement.simulation !== true
  ) return "delivered";
  if (acknowledgement?.in_doubt === true || acknowledgement === null) {
    return "in_doubt";
  }
  return "definite_failure";
}
