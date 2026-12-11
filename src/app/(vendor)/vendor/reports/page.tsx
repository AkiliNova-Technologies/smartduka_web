import { redirect } from "next/navigation";

// This route previously rendered hard-coded payout statements (including a
// commission that Mezora does not charge) and an export button that exported
// nothing. Settlement history lives on the transactions page, so this legacy
// URL redirects there and has no segment UI to validate as an instant target.
export const instant = false;

export default function VendorReportsAliasPage() {
  redirect("/vendor/transactions");
}
