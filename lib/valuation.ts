/** Unit prices and costs are USD. Round a unit to cents before multiplying by copies. */
type Quote = { name: string; price: number };
type Lot = { lang: string; card: string; variant: string; quantity: number; cost: number };

function cents(value: number) {
  // The shortest decimal representation avoids rounding 1.005 down to $1.00.
  const [digits, exponent = '0'] = String(value).split('e');
  const scaled = Math.round(Number(digits + 'e' + (Number(exponent) + 2)));
  if (!Number.isFinite(value) || value < 0 || !Number.isSafeInteger(scaled)) {
    throw Error('Invalid USD amount.');
  }
  return scaled;
}

export function validateEntry(quantity: number, cost: number) {
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10000) {
    throw Error('Enter a whole quantity from 1 to 10,000.');
  }
  const amount = cents(cost);
  if (amount / 100 !== cost || !Number.isSafeInteger(amount * quantity)) {
    throw Error('Enter a cost in dollars with up to two decimal places.');
  }
}

export function unitPrice(prices: Quote[] | undefined, variant: string) {
  const matches = prices?.filter(q => q.name === variant);
  if (matches?.length !== 1) return undefined;
  const price = matches[0].price;
  if (!Number.isFinite(price) || price < 0 || price * 100 > Number.MAX_SAFE_INTEGER) return undefined;
  return cents(price) / 100;
}

/** Repeated purchases of the same printing share one exposure. */
export function valuation<T extends Lot>(entries: T[], quote: (lot: T) => number | undefined) {
  const amounts = new Map<string, number>();
  let owned = 0, pricedCopies = 0, pricedLots = 0, value = 0, paid = 0, pricedCost = 0;
  for (const lot of entries) {
    const cost = cents(lot.cost) * lot.quantity;
    owned += lot.quantity;
    paid += cost;
    const price = quote(lot);
    if (price === undefined) continue;
    const amount = cents(price) * lot.quantity;
    pricedCopies += lot.quantity;
    pricedLots++;
    pricedCost += cost;
    value += amount;
    const group = JSON.stringify([lot.lang, lot.card, lot.variant]);
    amounts.set(group, (amounts.get(group) ?? 0) + amount);
  }
  if (![owned, paid, value].every(Number.isSafeInteger)) throw Error('Collection total exceeds safe precision.');
  const shares = [...amounts.values()].map(amount => value ? amount / value : 0);
  const concentration = shares.reduce((sum, weight) => sum + weight ** 2, 0);
  return {
    owned, pricedCopies, pricedLots, value: value / 100, paid: paid / 100,
    unpricedCost: (paid - pricedCost) / 100, gain: (value - pricedCost) / 100,
    largestShare: value ? shares.reduce((a, b) => Math.max(a, b), 0) : null,
    effectivePrintings: concentration ? 1 / concentration : null,
  };
}

export function csvCell(value: string | number) {
  const text = typeof value === 'string' && /^\s*[=+@-]/.test(value) ? "'" + value : String(value);
  return '"' + text.replaceAll('"', '""') + '"';
}
