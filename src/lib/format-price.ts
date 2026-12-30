// Pro Crypto Price Formatter (CoinMarketCap / DexScreener style)
// Converts micro-cap prices like 0.0000000025 into clean subscript notation ($0.0₈25) instead of 2.50e-9.

const SUBSCRIPT_DIGITS = ["₀", "₁", "₂", "₃", "₄", "₅", "₆", "₇", "₈", "₉"];

function toSubscript(n: number): string {
  return String(n)
    .split("")
    .map((ch) => SUBSCRIPT_DIGITS[Number(ch)] ?? ch)
    .join("");
}

export function formatCryptoPrice(p: number, compactHigh = false): string {
  if (!Number.isFinite(p) || p <= 0) return "$0.00";
  if (p >= 1000) {
    return `$${p.toLocaleString("en-US", {
      maximumFractionDigits: compactHigh ? 0 : 2,
    })}`;
  }
  if (p >= 1) return `$${p.toFixed(2)}`;
  if (p >= 0.01) return `$${p.toFixed(4)}`;
  if (p >= 0.0001) return `$${p.toFixed(5)}`;

  // Micro-cap coins (e.g. BLUB, FUD, HIPPO): count leading zeros after decimal point
  const fixed = p.toFixed(16);
  const match = fixed.match(/^0\.(0+)(\d+)/);
  if (match) {
    const zeroCount = match[1].length;
    const sig = match[2].slice(0, 3).replace(/0+$/, "") || match[2].slice(0, 2);
    return `$0.0${toSubscript(zeroCount)}${sig}`;
  }
  return `$${p.toPrecision(3)}`;
}
