import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  creditFeeInvoice,
  type FeeRow,
  type InvoiceRpcClient,
} from "./index.ts";
import type { DecimalMoneyString } from "../_shared/exact-money.ts";

type RpcCall = {
  fn: string;
  args: {
    p_invoice_id: string;
    p_tenant_id: string;
    p_amount: DecimalMoneyString;
  };
};

function fakeClient(): { client: InvoiceRpcClient; calls: RpcCall[] } {
  const calls: RpcCall[] = [];
  const client: InvoiceRpcClient = {
    // deno-lint-ignore require-await
    async rpc(fn, args) {
      calls.push({ fn, args });
      return null;
    },
  };
  return { client, calls };
}

const TENANT = "11111111-1111-1111-1111-111111111111";
const INVOICE = "22222222-2222-2222-2222-222222222222";

Deno.test("creditFeeInvoice honours an explicit override amount", async () => {
  const { client, calls } = fakeClient();
  const row: FeeRow = {
    id: "pay-partial",
    tenant_id: TENANT,
    amount: "5000.00",
    invoice_id: INVOICE,
  };
  assert(await creditFeeInvoice(client, row, -1, "1000.00"));
  assertEquals(calls, [{
    fn: "credit_invoice_amount_paid",
    args: {
      p_invoice_id: INVOICE,
      p_tenant_id: TENANT,
      p_amount: "-1000.00",
    },
  }]);
});

Deno.test("creditFeeInvoice with override <= 0 is a no-op", async () => {
  const { client, calls } = fakeClient();
  const row: FeeRow = {
    id: "pay-zero",
    tenant_id: TENANT,
    amount: "5000.00",
    invoice_id: INVOICE,
  };
  assertEquals(await creditFeeInvoice(client, row, -1, "0.00"), false);
  assertEquals(calls, []);
});

Deno.test("creditFeeInvoice without an override uses the stored row amount", async () => {
  const { client, calls } = fakeClient();
  const row: FeeRow = {
    id: "pay-full",
    tenant_id: TENANT,
    amount: "250.00",
    invoice_id: INVOICE,
  };
  assert(await creditFeeInvoice(client, row, 1));
  assertEquals(calls[0].args.p_amount, "250.00");
});
