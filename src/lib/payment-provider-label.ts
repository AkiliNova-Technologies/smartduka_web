/** Brand-correct names for payment providers; unknown codes are humanized. */
const PROVIDER_LABELS: Record<string, string> = {
  MTN_MOMO: "MTN MoMo",
  AIRTEL_MONEY: "Airtel Money",
  PESAPAL: "Pesapal",
};

export function paymentProviderLabel(code: string | null | undefined) {
  if (!code) return "—";
  return PROVIDER_LABELS[code.toUpperCase()]
    ?? code.replaceAll("_", " ").toLowerCase().replace(/^./, (letter) => letter.toUpperCase());
}
