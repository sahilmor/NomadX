import { useMemo } from "react";
import { differenceInDays } from "date-fns";
import { useTripExpenses } from "@/services/expense.service";
import {
  useTripTransport,
  type TransportOption,
  type Stay,
  type CityStopInfo,
} from "@/services/stays-transport.service";
import type { Tables } from "@/integrations/supabase/types";

type ItineraryItem = Tables<"ItineraryItem">;

export // One canonical category model shared by the summary cards and the log badges.
type Category = "Stay" | "Food" | "Transport" | "Activities" | "Shopping" | "Other";

// A unified budget row. `expenseId` is set when a real Expense row backs this
// row (pick rows directly; plan-estimate rows via a hidden "Split anchor"
// expense created on demand so they can be split too).
export type UnifiedExpenseRow = {
  key: string;
  date: Date | null;
  title: string;
  category: Category;
  amount: number;
  source: "pick" | "manual";
  raw: ItineraryItem | null;
  expenseId: string | null;
  isPerPerson?: boolean;
  baseAmount?: number;
  peopleMultiplier?: number;
};

export const normalizeCategory = (raw: string): Category => {
  switch (raw) {
    case "STAY": return "Stay";
    case "FOOD": return "Food";
    case "TRANSPORT": case "MOVE": return "Transport";
    case "SIGHT": case "ACTIVITY": case "ENTERTAINMENT": return "Activities";
    case "SHOPPING": return "Shopping";
    default: return "Other";
  }
};

/**
 * The trip's planned spend: picked stays and transport (scaled per traveler
 * where the price is per person) plus food/activity estimates from the
 * itinerary. Shared by the Budget tab and the per-person headline.
 */
export const useTripBudget = (
  tripId: string,
  trip: Pick<Tables<"Trip">, "budgetCap" | "totalTravelers"> | null | undefined,
  itinerary: ItineraryItem[],
  cityStops: CityStopInfo[]
) => {
  const { data: expenseRows, isLoading: isLoadingExpenses } = useTripExpenses(tripId);
  const { data: transportOptions } = useTripTransport(tripId);

  // Nights available per city — used to multiply per-day local transport costs.
  const cityNightsByName = useMemo(() => {
    const map: Record<string, number> = {};
    cityStops.forEach((cs) => {
      try {
        map[cs.name.toLowerCase()] = Math.max(1, differenceInDays(new Date(cs.departure), new Date(cs.arrival)));
      } catch {
        map[cs.name.toLowerCase()] = 1;
      }
    });
    return map;
  }, [cityStops]);

  const optionById = useMemo(() => {
    const m = new Map<string, TransportOption>();
    (transportOptions || []).forEach((o) => m.set(o.id, o));
    return m;
  }, [transportOptions]);

  const budgetData = useMemo(() => {
    const items: UnifiedExpenseRow[] = [];

    // Hidden anchor expenses created so plan-estimate rows can be split.
    // They carry the same money as their itinerary row, so they are excluded
    // from all budget math — they exist only to hang SplitShare rows on.
    const anchorByItinId = new Map<string, { id: string; payerId: string | null }>();
    for (const e of expenseRows || []) {
      const m = (e.notes || "").match(/^Split anchor (\S+)/);
      if (m) anchorByItinId.set(m[1], { id: e.id, payerId: e.payerId });
    }

    // 1) Exact picks from the Expense table (stays + transport the user chose).
    //    Stay amounts are already costPerNight x nights. LOCAL transport picks
    //    are per-day, so they are multiplied by the nights in that city.
    //    Per-person costs (hostel beds, bus/train tickets) are then multiplied
    //    by the trip's traveler count to reflect the real group cost.
    const travelers = Math.max(1, trip?.totalTravelers || 1);
    for (const e of expenseRows || []) {
      if ((e.notes || "").startsWith("Split anchor")) continue;
      let amount = e.amount || 0;
      let title = (e.notes || e.category).replace(/^Stay pick \S+ \u2014 /, "").replace(/^Transport pick \S+ \u2014 /, "");
      let peopleMultiplier = 1;

      const pickMatch = (e.notes || "").match(/^Transport pick (\S+)/);
      if (pickMatch) {
        const opt = optionById.get(pickMatch[1]);
        if (opt && opt.scope === "LOCAL") {
          const nights = cityNightsByName[(opt.fromCity || "").toLowerCase()];
          if (nights && nights > 1 && opt.cost != null) {
            amount = opt.cost * nights;
            title = `${title} \u00d7 ${nights} days`;
          }
        }
      }

      if (e.isPerPerson && travelers > 1) {
        peopleMultiplier = travelers;
        amount = amount * travelers;
        title = `${title} \u00d7 ${travelers} travelers`;
      }

      items.push({
        key: `exp-${e.id}`,
        date: e.createdAt ? new Date(e.createdAt) : null,
        title,
        category: normalizeCategory(e.category),
        amount,
        source: "pick",
        raw: null,
        expenseId: e.id,
        isPerPerson: !!e.isPerPerson,
        baseAmount: e.amount || 0,
        peopleMultiplier,
      });
    }

    // 2) Itinerary costs. AI plan Stay/Move estimates are skipped: those costs
    //    come from the user's picks, so counting them would double count.
    //    Expenses logged by hand on the Budget tab are always counted; they
    //    are the ones with no start time (AI plan items always carry one —
    //    the same split migration 018 relies on).
    for (const item of itinerary || []) {
      if (!item.cost || item.cost <= 0) continue;
      if ((item.kind === "STAY" || item.kind === "MOVE") && item.startTime) continue;
      // AI estimates are one traveler's price; logged expenses are group totals.
      const perPerson = item.isPerPerson && travelers > 1;
      items.push({
        key: `itin-${item.id}`,
        date: item.day ? new Date(item.day) : null,
        title: perPerson ? `${item.title} \u00d7 ${travelers} travelers` : item.title,
        category: normalizeCategory(item.kind),
        amount: perPerson ? item.cost * travelers : item.cost,
        source: "manual",
        raw: item,
        expenseId: anchorByItinId.get(item.id)?.id ?? null,
        isPerPerson: item.isPerPerson,
        baseAmount: item.cost,
        peopleMultiplier: perPerson ? travelers : 1,
      });
    }

    const totals: Record<Category, number> = {
      Stay: 0, Food: 0, Transport: 0, Activities: 0, Shopping: 0, Other: 0,
    };
    let totalSpent = 0;
    for (const it of items) {
      totals[it.category] += it.amount;
      totalSpent += it.amount;
    }

    items.sort(
      (a, b) => (b.date?.getTime() || 0) - (a.date?.getTime() || 0)
    );

    const totalBudget = trip?.budgetCap || 0;
    return {
      items,
      totals,
      totalSpent,
      budgetRemaining: totalBudget - totalSpent,
      budgetProgress: totalBudget > 0 ? (totalSpent / totalBudget) * 100 : 0,
    };
  }, [expenseRows, itinerary, trip, cityNightsByName, optionById]);

  return { budgetData, expenseRows, isLoadingExpenses };
};

/**
 * Cost of what hasn't been picked yet, at the cheapest option: a stay for
 * each city with no picked stay, and a ticket for each intercity leg with no
 * picked transport. Lets a fresh AI plan show a realistic per-person figure
 * before anyone picks anything. Prices follow the same basis as picks
 * (per-person prices x travelers, per-room/vehicle prices as-is).
 * ponytail: local daily transport left out; add if fresh-plan totals still read low.
 */
export const estimateUnpicked = (
  stays: Stay[],
  transport: TransportOption[],
  cityStops: CityStopInfo[],
  travelers: number
) => {
  const group = (cost: number, perPerson: boolean) => (perPerson ? cost * travelers : cost);

  let staysTotal = 0;
  for (const city of cityStops) {
    const options = stays.filter((s) => s.cityStopId === city.id);
    if (!options.length || options.some((s) => s.nights > 0)) continue;
    const nights = Math.max(1, differenceInDays(new Date(city.departure), new Date(city.arrival)));
    staysTotal += Math.min(...options.map((s) => group(s.costPerNight, s.isPerPerson))) * nights;
  }

  const legs = new Map<string, TransportOption[]>();
  for (const o of transport) {
    if (o.scope !== "INTERCITY" || o.cost == null) continue;
    const key = `${o.fromCity}→${o.toCity}`;
    legs.set(key, [...(legs.get(key) || []), o]);
  }
  let transportTotal = 0;
  for (const options of legs.values()) {
    if (options.some((o) => o.selected)) continue;
    transportTotal += Math.min(...options.map((o) => group(o.cost as number, o.isPerPerson)));
  }

  return staysTotal + transportTotal;
};
