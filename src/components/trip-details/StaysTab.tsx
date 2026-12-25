import { useMemo } from "react";
import {
  BedDouble,
  MapPin,
  Check,
  ExternalLink,
  Minus,
  Plus,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn, money } from "@/lib/utils";
import { differenceInDays } from "date-fns";
import type { Stay, CityStopInfo } from "@/services/stays-transport.service";
import { bookingUrl, earnsCommission, googleMapsUrl } from "@/lib/bookingLinks";
import { BookingLink } from "./BookingLink";

interface StaysTabProps {
  stays: Stay[];
  cityStops: CityStopInfo[];
  tripNights: number;
  travelers?: number;
  onSetNights: (stay: Stay, nights: number) => void;
  isSetting: boolean;
  readOnly?: boolean;
}

const tierConfig: Record<string, { label: string; className: string }> = {
  BUDGET: { label: "Budget", className: "bg-primary/10 text-primary" },
  MIDRANGE: { label: "Mid-range", className: "bg-secondary text-foreground" },
  UNIQUE: { label: "Unique stay", className: "bg-route-light text-foreground" },
};

const StaysTab = ({ stays, cityStops, tripNights, travelers = 1, onSetNights, isSetting, readOnly = false }: StaysTabProps) => {
  // nights available per city, from the CityStop dates (fall back to trip nights)
  const cityNights = useMemo(() => {
    const map: Record<string, number> = {};
    cityStops.forEach((cs) => {
      try {
        const n = differenceInDays(new Date(cs.departure), new Date(cs.arrival));
        map[cs.id] = Math.max(1, n);
      } catch {
        map[cs.id] = tripNights;
      }
    });
    return map;
  }, [cityStops, tripNights]);

  const cityNames = useMemo(() => {
    const map: Record<string, string> = {};
    cityStops.forEach((cs) => (map[cs.id] = cs.name));
    return map;
  }, [cityStops]);
  const stopById = useMemo(() => new Map(cityStops.map((cs) => [cs.id, cs])), [cityStops]);

  const grouped = useMemo(() => {
    const map = new Map<string, Stay[]>();
    stays.forEach((s) => {
      const key = s.cityStopId || "unknown";
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(s);
    });
    const at = ([id]: [string, unknown]) => cityStops.findIndex((c) => c.id === id);
    return Array.from(map.entries()).sort((a, b) => at(a) - at(b));
  }, [stays, cityStops]);

  const totalPicked = useMemo(
    () => stays.reduce((sum, s) => sum + (s.nights > 0 ? s.nights : 0), 0),
    [stays]
  );
  const totalStayCost = useMemo(
    () =>
      stays.reduce(
        (sum, s) =>
          sum +
          (s.nights > 0
            ? s.nights * s.costPerNight * (s.isPerPerson ? travelers : 1)
            : 0),
        0
      ),
    [stays, travelers]
  );

  if (!stays.length) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        <BedDouble className="w-10 h-10 mx-auto mb-3 opacity-40" />
        <p className="text-sm">
          No stay options yet. Generate an AI plan for this trip to get hotel, hostel and homestay picks.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-lg border bg-muted/40 p-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs sm:text-sm text-muted-foreground">
          Assign nights to stays — same city can split across multiple stays. Your budget only counts what you assign. Names and prices are AI estimates: check the real price and availability before you book.{earnsCommission && " Booking links may earn NomadX a small commission; your price stays the same."}
        </p>
        {totalPicked > 0 && (
          <Badge variant="secondary" className="whitespace-nowrap">
            {totalPicked}/{tripNights} nights, {money(totalStayCost)}
          </Badge>
        )}
      </div>

      {grouped.map(([cityStopId, options]) => {
        const budget = cityNights[cityStopId] ?? tripNights;
        const used = options.reduce((sum, s) => sum + (s.nights > 0 ? s.nights : 0), 0);
        return (
          <div key={cityStopId} className="space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-1">
              <h3 className="text-xl font-black tracking-tight flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-primary" />
                {cityNames[cityStopId] || "Your trip"}
              </h3>
              <Badge variant="outline" className="text-xs">
                {used}/{budget} nights assigned
              </Badge>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {options.map((stay) => {
                const tier = tierConfig[stay.tier] || tierConfig.BUDGET;
                const picked = stay.nights > 0;
                const canAdd = stay.nights < tripNights;
                return (
                  <Card
                    key={stay.id}
                    className={cn(
                      "transition-all hover:shadow-md",
                      picked && "ring-2 ring-primary border-primary/50"
                    )}
                  >
                    <CardContent className="p-4 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <Badge variant="secondary" className={cn("text-xs", tier.className)}>
                          {tier.label}
                        </Badge>
                        {picked && (
                          <Badge className="text-xs bg-primary">
                            <Check className="w-3 h-3 mr-0.5" />
                            {stay.nights}N
                          </Badge>
                        )}
                      </div>
                      <p className="font-semibold text-sm leading-snug">{stay.name}</p>
                      {stay.location && (
                        <p className="text-xs text-muted-foreground flex items-center gap-1">
                          <MapPin className="w-3 h-3 flex-shrink-0" /> {stay.location}
                        </p>
                      )}
                      <div className="flex items-baseline gap-1 flex-wrap">
                        <span className="text-lg font-bold tabular-nums">{money(stay.costPerNight)}</span>
                        <span className="text-xs text-muted-foreground">
                          /night{stay.isPerPerson && travelers > 1 ? ` \u00d7 ${travelers} people` : ", per room/bed"}
                        </span>
                        {picked && (
                          <span className="text-xs text-muted-foreground ml-auto tabular-nums">
                            = {money(stay.nights * stay.costPerNight * (stay.isPerPerson ? travelers : 1))}
                          </span>
                        )}
                      </div>

                      <div className="flex gap-1.5">
                        <Button asChild size="sm" variant="outline" className="flex-1 h-8 text-xs">
                          <a href={googleMapsUrl(stay)} target="_blank" rel="noopener noreferrer">
                            <ExternalLink className="w-3 h-3 mr-1" /> Maps
                          </a>
                        </Button>
                        <BookingLink
                          site="booking.com"
                          kind="stay"
                          href={bookingUrl(stay, stay.cityStopId ? stopById.get(stay.cityStopId) : undefined, travelers)}
                        >
                          Book
                        </BookingLink>
                      </div>

                      <div className="flex items-center justify-between rounded-md border p-1">
                        {!readOnly && (
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7"
                          disabled={isSetting || !picked}
                          onClick={() => onSetNights(stay, stay.nights - 1)}
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </Button>
                        )}
                        <span className="text-xs text-muted-foreground">
                          {picked ? `${stay.nights} night${stay.nights > 1 ? "s" : ""}` : "not picked"}
                        </span>
                        {!readOnly && (
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7"
                          disabled={isSetting || (!canAdd && !picked) || stay.nights >= tripNights}
                          onClick={() => onSetNights(stay, Math.min(stay.nights + 1, tripNights))}
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default StaysTab;
