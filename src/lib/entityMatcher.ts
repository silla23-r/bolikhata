import { Customer, InventoryItem } from "@prisma/client";
import { CustomerCandidate, ParsedLineItem } from "./types";

const HONORIFICS = new Set(["ji", "bhai", "sahab", "saab", "aunty", "uncle", "madam", "sir"]);

/**
 * Normalizes Indian English / Hinglish phonetic variations so
 * "Sarma ji" matches "Sharma Ji" and "toor daal" matches "Toor Dal".
 */
export function phoneticNormalize(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/aa/g, "a")
    .replace(/ee/g, "i")
    .replace(/oo/g, "u")
    .replace(/ph/g, "f")
    .replace(/sh/g, "s")
    .replace(/bh/g, "b")
    .replace(/dh/g, "d")
    .replace(/th/g, "t")
    .replace(/kh/g, "k")
    .replace(/gh/g, "g")
    .replace(/v/g, "w")
    .replace(/\s+/g, " ")
    .trim();
}

function stripHonorifics(name: string): string {
  const tokens = phoneticNormalize(name)
    .split(" ")
    .filter((t) => t && !HONORIFICS.has(t));
  return tokens.join(" ");
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const dp: number[][] = Array.from({ length: a.length + 1 }, () =>
    Array(b.length + 1).fill(0)
  );
  for (let i = 0; i <= a.length; i++) dp[i][0] = i;
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[a.length][b.length];
}

function similarity(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const maxLen = Math.max(a.length, b.length);
  return Math.max(0, 1 - levenshtein(a, b) / maxLen);
}

export interface CustomerMatchResult {
  exactCustomer: Customer | null;
  candidates: CustomerCandidate[];
  isAmbiguous: boolean;
}

/**
 * Matches a spoken customer name against the shop's customer roster.
 * Intentionally detects duplicate first-name matches (e.g. "Ramesh" -> Ramesh Kumar & Ramesh Yadav)
 * so the UI triggers One-Tap Disambiguation instead of corrupting the wrong ledger.
 */
export function matchCustomer(
  spokenName: string | null,
  customers: Customer[]
): CustomerMatchResult {
  if (!spokenName || !spokenName.trim()) {
    return { exactCustomer: null, candidates: [], isAmbiguous: false };
  }

  const queryNorm = phoneticNormalize(spokenName);
  const queryCore = stripHonorifics(spokenName);

  const scored = customers
    .map((c) => {
      const nameNorm = phoneticNormalize(c.name);
      const nameCore = stripHonorifics(c.name);
      const aliasList = c.aliases
        .split(",")
        .map((a) => phoneticNormalize(a))
        .filter(Boolean);

      let score = Math.max(
        similarity(queryNorm, nameNorm),
        similarity(queryCore, nameCore)
      );

      // Exact first-name or core-token match check
      const nameTokens = nameCore.split(" ").filter(Boolean);
      const queryTokens = queryCore.split(" ").filter(Boolean);

      if (
        queryTokens.length === 1 &&
        nameTokens.length >= 1 &&
        (nameTokens[0] === queryTokens[0] ||
          similarity(nameTokens[0], queryTokens[0]) >= 0.85)
      ) {
        score = Math.max(score, 0.88);
      }

      for (const alias of aliasList) {
        if (alias === queryNorm || alias === queryCore) {
          score = Math.max(score, 0.96);
        } else {
          score = Math.max(score, similarity(queryCore, alias));
        }
      }

      return { customer: c, score };
    })
    .filter((entry) => entry.score >= 0.62)
    .sort((a, b) => b.score - a.score);

  if (scored.length === 0) {
    return { exactCustomer: null, candidates: [], isAmbiguous: false };
  }

  const top = scored[0];
  const closeCompetitors = scored.filter(
    (s) => s.score >= 0.78 && top.score - s.score <= 0.12
  );

  // If multiple customers share the same first name (e.g. Ramesh Kumar vs Ramesh Yadav)
  if (closeCompetitors.length > 1) {
    return {
      exactCustomer: null,
      candidates: closeCompetitors.map((c) => ({
        id: c.customer.id,
        name: c.customer.name,
        phone: c.customer.phone,
        cachedBalancePaise: c.customer.cachedBalancePaise,
        score: Number(c.score.toFixed(2)),
      })),
      isAmbiguous: true,
    };
  }

  if (top.score >= 0.82) {
    return {
      exactCustomer: top.customer,
      candidates: [
        {
          id: top.customer.id,
          name: top.customer.name,
          phone: top.customer.phone,
          cachedBalancePaise: top.customer.cachedBalancePaise,
          score: Number(top.score.toFixed(2)),
        },
      ],
      isAmbiguous: false,
    };
  }

  return {
    exactCustomer: null,
    candidates: scored.slice(0, 3).map((c) => ({
      id: c.customer.id,
      name: c.customer.name,
      phone: c.customer.phone,
      cachedBalancePaise: c.customer.cachedBalancePaise,
      score: Number(c.score.toFixed(2)),
    })),
    isAmbiguous: true,
  };
}

/**
 * Matches parsed line items against the store's inventory catalog
 * and auto-calculates estimated prices when the shopkeeper didn't speak an amount.
 */
export function enrichItemsWithCatalog(
  items: ParsedLineItem[],
  inventory: InventoryItem[]
): { enrichedItems: ParsedLineItem[]; computedTotalInr: number } {
  let computedTotalInr = 0;

  const enrichedItems = items.map((item) => {
    const queryNorm = phoneticNormalize(item.name);
    let bestMatch: InventoryItem | null = null;
    let bestScore = 0;

    for (const inv of inventory) {
      const invNorm = phoneticNormalize(inv.name);
      const aliases = inv.aliases
        .split(",")
        .map((a) => phoneticNormalize(a))
        .filter(Boolean);

      let score = similarity(queryNorm, invNorm);
      if (invNorm.includes(queryNorm) || queryNorm.includes(invNorm)) {
        score = Math.max(score, 0.9);
      }
      for (const alias of aliases) {
        if (alias === queryNorm || queryNorm.includes(alias) || alias.includes(queryNorm)) {
          score = Math.max(score, 0.94);
        } else {
          score = Math.max(score, similarity(queryNorm, alias));
        }
      }

      if (score > bestScore) {
        bestScore = score;
        bestMatch = inv;
      }
    }

    if (bestMatch && bestScore >= 0.65) {
      const unitPriceInr = Math.round(bestMatch.pricePerUnitPaise / 100);
      const linePrice =
        item.estimated_price && item.estimated_price > 0
          ? item.estimated_price
          : Math.round(unitPriceInr * (item.quantity || 1));

      computedTotalInr += linePrice;
      return {
        name: bestMatch.name,
        inventoryItemId: bestMatch.id,
        quantity: item.quantity || 1,
        unit: item.unit || bestMatch.unit,
        estimated_price: linePrice,
      };
    }

    const fallbackPrice = item.estimated_price || 0;
    computedTotalInr += fallbackPrice;
    return {
      ...item,
      inventoryItemId: null,
      estimated_price: fallbackPrice,
    };
  });

  return { enrichedItems, computedTotalInr };
}
