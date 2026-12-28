import L from "leaflet";
import { Link, useParams } from "react-router-dom";
import {
  useTrip,
  useTripMembers,
  TripMemberWithUser,
  TripWithOwner,
} from "@/services/trip.service";
import { useTripItinerary, useTripPOIs } from "@/services/itinerary.service";
import {
  useTripStays,
  useTripTransport,
  useTripCityStops,
  useSetStayNights,
  useToggleTransport,
} from "@/services/stays-transport.service";
import { ChevronLeft, Copy, Check } from "lucide-react";
import { format, differenceInDays, eachDayOfInterval } from "date-fns";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { useTripRealtime } from "@/services/realtime.service";
import LoadingSpinner from "@/components/LoadingSpinner";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { useAuth } from "@/contexts/AuthContext";
import { useQueryClient, useMutation } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

import ItineraryTab from "@/components/trip-details/ItineraryTab";
import DayPicker, { type TripDay } from "@/components/trip-details/DayPicker";
import RouteMap, { cityRoute, type RoutePoint } from "@/components/trip-details/RouteMap";
import { ItineraryItemDialog } from "@/components/trip-details/ItineraryItemDialog";
import PoisTab from "@/components/trip-details/PoisTab";
import BudgetTab from "@/components/trip-details/BudgetTab";
import MembersTab from "@/components/trip-details/MembersTab";
import StaysTab from "@/components/trip-details/StaysTab";
import TransportTab from "@/components/trip-details/TransportTab";
import { useTripBudget, estimateUnpicked } from "@/hooks/useTripBudget";

const TABS = [
  { value: "itinerary", label: "Plan" },
  { value: "pois", label: "Places" },
  { value: "stays", label: "Stays" },
  { value: "transport", label: "Travel" },
  { value: "budget", label: "Money" },
  { value: "members", label: "Crew" },
];
const panel = "mt-0 px-4 py-5 lg:col-start-2 lg:row-start-2 lg:px-6 lg:pb-10 lg:pt-0";

const TripDetail = () => {
  // Route is /my-trips/:tripId, so the param is always present.
  const { tripId } = useParams() as { tripId: string };
  const { user, isLoading: isAuthLoading } = useAuth();

  const { data: trip, isLoading: isLoadingTrip } =
    useTrip(tripId) as { data: TripWithOwner | null; isLoading: boolean };

  const { data: itinerary, isLoading: isLoadingItinerary } =
    useTripItinerary(tripId);

  const { data: pois, isLoading: isLoadingPOIs } = useTripPOIs(tripId);

  const { data: members, isLoading: isLoadingMembers } =
    useTripMembers(tripId);

  const { data: stays, isLoading: isLoadingStays } = useTripStays(tripId);
  const { data: transportOptions, isLoading: isLoadingTransport } =
    useTripTransport(tripId);
  const { data: cityStops } = useTripCityStops(tripId);
  // Same numbers as the Budget tab, so the headline and the tab never disagree.
  const { budgetData } = useTripBudget(tripId, trip, itinerary || [], cityStops || []);

  // --- Realtime collaboration (phase 6) ---
  const { isLive } = useTripRealtime(tripId);

  // NOTE: all hooks must stay ABOVE the early returns below, or React
  // unmounts the tree ("rendered fewer hooks than expected") -> white page.
  const nights = trip
    ? Math.max(1, differenceInDays(new Date(trip.endDate), new Date(trip.startDate)))
    : 1;

  const setStayNights = useSetStayNights();
  const toggleTransport = useToggleTransport();

  // --- Route map and day selection ---
  const [tab, setTab] = useState("itinerary");
  const [pickedDay, setPickedDay] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Tables<"ItineraryItem"> | "new" | null>(null);
  const onPlan = tab === "itinerary";

  // Every day of the trip (plus any stop dated outside it) and the city you're in.
  const days = useMemo<TripDay[]>(() => {
    if (!trip) return [];
    const all = new Set((itinerary || []).map((i) => i.day.slice(0, 10)));
    const [start, end] = [new Date(trip.startDate), new Date(trip.endDate)];
    if (start <= end) eachDayOfInterval({ start, end }).forEach((d) => all.add(format(d, "yyyy-MM-dd")));
    return [...all].sort().map((day) => ({
      day,
      city: (cityStops || []).filter((c) => c.arrival.slice(0, 10) <= day).pop()?.name,
    }));
  }, [trip, itinerary, cityStops]);

  const cities = useMemo(() => cityRoute(cityStops || []), [cityStops]);

  // Where each stop is. AI plans only give some stops a location, and now and then a wrong one.
  // ponytail: anything over 50 km from every city counts as wrong (real outings reach ~40 km);
  // geocode when the plan is made if day trips start losing their pins.
  const places = useMemo(() => {
    const byId = new Map(
      (pois || [])
        .filter((p) => p.lat && p.lng && (!cities.length || cities.some((c) => L.latLng(c).distanceTo(p) < 50_000)))
        .map((p) => [p.id, p])
    );
    return new Map((itinerary || []).flatMap((i) => (i.poiId && byId.has(i.poiId) ? [[i.id, byId.get(i.poiId)!] as const] : [])));
  }, [itinerary, pois, cities]);

  // Opens on today while the trip is on, else on the whole route.
  const today = format(new Date(), "yyyy-MM-dd");
  const day = pickedDay ?? (days.some((d) => d.day === today) ? today : cities.length > 1 || !days.length ? "all" : days[0].day);

  const points = useMemo<RoutePoint[]>(() => {
    if (day === "all") return cities;
    const stops = (itinerary || [])
      .filter((i) => i.day.slice(0, 10) === day)
      .flatMap((i, idx) => {
        const p = places.get(i.id);
        return p ? [{ id: i.id, n: idx + 1, lat: p.lat, lng: p.lng, label: p.name }] : [];
      });
    const city = cities.find((c) => c.label === days.find((d) => d.day === day)?.city);
    return stops.length || !city ? stops : [city];
  }, [day, days, cities, itinerary, places]);

  const changeDay = (d: string) => {
    setPickedDay(d);
    setSelectedId(null);
    window.scrollTo({ top: 0 });
  };
  // A stop in the list: show its pin (on phones the list may be covering the map).
  const handleStopClick = (id: string) => {
    setSelectedId(id);
    if (window.innerWidth < 1024) window.scrollTo({ top: 0, behavior: "smooth" });
  };
  // A pin on the map: open that city's first day, or show the stop in the list.
  const handlePinClick = (id: string) => {
    const city = cityStops?.find((c) => c.id === id);
    if (city) return changeDay(city.arrival.slice(0, 10));
    setSelectedId(id);
    document.getElementById(`stop-${id}`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  };

  // --- Share link state (phase 3) ---
  const queryClient = useQueryClient();
  const [shareOpen, setShareOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const shareMutation = useMutation({
    mutationFn: async (updates: {
      visibility: "PRIVATE" | "LINK" | "PUBLIC";
      publicId?: string;
    }) => {
      const { error } = await supabase
        .from("Trip")
        .update(updates)
        .eq("id", tripId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["trip", tripId] });
      queryClient.invalidateQueries({ queryKey: ["userTrips"] });
      queryClient.invalidateQueries({ queryKey: ["upcomingTrips"] });
    },
  });
  // Mirrors the database rules (migration 014): owner and EDITORs change the
  // trip; VIEWERs ("Can view only") see everything but edit nothing.
  const myRole =
    trip?.ownerId === user?.id
      ? "OWNER"
      : (members as TripMemberWithUser[] | undefined)?.find((m) => m.userId === user?.id)?.role;
  const readOnly = myRole !== "OWNER" && myRole !== "EDITOR";

  const linkEnabled = trip?.visibility === "LINK" || trip?.visibility === "PUBLIC";
  const shareLink = trip?.publicId
    ? `${window.location.origin}/t/${trip.publicId}`
    : null;

  const isLoading =
    isAuthLoading ||
    isLoadingTrip ||
    isLoadingItinerary ||
    isLoadingPOIs ||
    isLoadingMembers ||
    isLoadingStays ||
    isLoadingTransport;

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <LoadingSpinner fullscreen text="Loading trip details..." />
      </div>
    );
  }

  if (!trip) {
    return (
      <div className="min-h-screen bg-background text-foreground flex items-center justify-center px-4">
        <p className="text-center text-sm sm:text-base text-muted-foreground">
          Trip not found or you do not have permission to view it.
        </p>
      </div>
    );
  }

  const startDate = new Date(trip.startDate);
  const endDate = new Date(trip.endDate);
  const travelers = Math.max(1, trip.totalTravelers || 1);
  const unpicked = estimateUnpicked(stays || [], transportOptions || [], cityStops || [], travelers);
  const estimatedTotal = budgetData.totalSpent + unpicked;

  return (
    <>
      {/* Share dialog */}
      <Dialog open={shareOpen} onOpenChange={setShareOpen}>
        <DialogContent className="sm:max-w-[460px]">
          <DialogHeader>
            <DialogTitle>Share this trip</DialogTitle>
            <DialogDescription>
              Anyone with the link can view a read-only version of the plan.
              Costs and member details are never shared.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-1">
            <div className="flex items-center justify-between rounded-lg bg-muted/30 p-3">
              <div className="space-y-0.5">
                <p className="text-sm font-medium">Anyone with the link</p>
                <p className="text-xs text-muted-foreground">
                  {linkEnabled
                    ? "Sharing is on — turn off to revoke the link."
                    : "Turn on to generate a shareable link."}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={linkEnabled}
                disabled={shareMutation.isPending}
                className={`relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full transition-colors ${
                  linkEnabled ? "bg-primary" : "bg-muted-foreground/30"
                }`}
                onClick={() => {
                  setCopied(false);
                  shareMutation.mutate(
                    linkEnabled
                      ? { visibility: "PRIVATE" }
                      : {
                          visibility: "LINK",
                          publicId: trip.publicId || crypto.randomUUID(),
                        }
                  );
                }}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-background transition-transform ${
                    linkEnabled ? "translate-x-6" : "translate-x-1"
                  }`}
                />
              </button>
            </div>

            {linkEnabled && shareLink && (
              <div className="space-y-2">
                <Label className="text-xs">Share link</Label>
                <div className="flex gap-2">
                  <Input
                    readOnly
                    value={shareLink}
                    onFocus={(e) => e.currentTarget.select()}
                  />
                  <Button
                    type="button"
                    className="flex-shrink-0"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(shareLink);
                        setCopied(true);
                        setTimeout(() => setCopied(false), 2000);
                      } catch {
                        // clipboard blocked — the input is selectable above
                      }
                    }}
                  >
                    {copied ? (
                      <Check className="w-4 h-4" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                    {copied ? "Copied" : "Copy"}
                  </Button>
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <Tabs
        value={tab}
        onValueChange={(t) => {
          setTab(t);
          window.scrollTo({ top: 0 });
        }}
        className="relative pb-24 lg:grid lg:min-h-[calc(100dvh-4rem)] lg:grid-cols-[440px_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:pb-0"
      >
        {/* Floats over the map on Plan; a plain bar above the other tabs. On phones the tabs sit at the bottom. */}
        <div
          className={cn(
            "absolute right-4 top-4 z-20 flex flex-wrap items-start justify-between gap-3 lg:sticky lg:right-auto lg:top-16 lg:col-start-2 lg:row-start-1 lg:px-6 lg:py-5",
            onPlan ? "lg:pointer-events-none lg:[&>*]:pointer-events-auto" : "lg:bg-background"
          )}
        >
          <TabsList className="max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:grid max-lg:h-auto max-lg:grid-cols-6 max-lg:rounded-none max-lg:border-t max-lg:border-border max-lg:pl-[max(0.5rem,env(safe-area-inset-left))] max-lg:pr-[max(0.5rem,env(safe-area-inset-right))] max-lg:pb-[max(0.5rem,env(safe-area-inset-bottom))] max-lg:pt-2 lg:shadow-[0_8px_24px_hsl(var(--foreground)/0.12)]">
            {TABS.map(({ value, label }) => (
              <TabsTrigger key={value} value={value} className="max-lg:px-0 max-lg:text-sm lg:px-3 xl:px-4">
                {label}
              </TabsTrigger>
            ))}
          </TabsList>
          {!readOnly && onPlan && (
            <div className="flex gap-2">
              <Button variant="outline" className="floating border-transparent lg:h-[54px] lg:text-base" onClick={() => setShareOpen(true)}>
                {linkEnabled ? "Shared" : "Share"}
              </Button>
              <Button className="floating hidden bg-route lg:inline-flex lg:h-[54px] lg:text-base" onClick={() => setEditing("new")}>
                Add a stop
              </Button>
            </div>
          )}
        </div>

        {/* PLAN: the map. On phones it stays put while the day list slides over it. */}
        <TabsContent
          value="itinerary"
          className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-0 mt-0 h-[44dvh] sm:top-[calc(4rem+env(safe-area-inset-top))] lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:h-[calc(100dvh-4rem)]"
        >
          <RouteMap points={points} selectedId={selectedId} onSelect={handlePinClick} />
          {points.length === 0 || (day !== "all" && !points[0].n) ? (
            <p className="floating absolute left-1/2 top-1/3 w-max max-w-[80%] -translate-x-1/2 px-4 py-3 text-center font-semibold">
              {(itinerary || []).length === 0 ? "Your route shows up here once there's a plan." : "This day's stops have no map location yet."}
            </p>
          ) : null}
          <div className="floating absolute inset-x-6 bottom-6 hidden px-4 py-3.5 lg:block">
            <DayPicker days={days} value={day} onChange={changeDay} />
          </div>
        </TabsContent>

        <aside
          className={cn(
            "relative z-10 bg-card px-5 py-5 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:mt-0 lg:rounded-none lg:px-7 lg:py-6 lg:shadow-none",
            onPlan && "-mt-5 min-h-[56dvh] rounded-t-[20px] shadow-[0_-8px_24px_hsl(var(--foreground)/0.14)]"
          )}
        >
          <div className="flex items-center justify-between gap-4 font-semibold">
            <Link to="/my-trips" className="-ml-1 inline-flex h-9 items-center gap-1 underline-offset-4 hover:underline">
              <ChevronLeft className="h-5 w-5" /> All trips
            </Link>
            <span className="flex items-center gap-4">
              {isLive && (
                <span className="inline-flex items-center gap-1.5 text-muted-foreground" title="Changes by trip members appear here live">
                  <span className="h-2 w-2 rounded-full bg-primary" /> Live
                </span>
              )}
              <Link to={`/my-trips/${tripId}/summary`} className="inline-flex h-9 items-center underline-offset-4 hover:underline">
                PDF
              </Link>
            </span>
          </div>
          <h1 className="mt-2 break-words text-[34px] font-black leading-none tracking-[-0.04em] lg:text-[46px]">{trip.title}</h1>
          <p className="mb-5 mt-1.5 text-muted-foreground">
            {format(startDate, startDate.getMonth() === endDate.getMonth() ? "d" : "d MMMM")} to {format(endDate, "d MMMM yyyy")},{" "}
            {travelers} {travelers === 1 ? "person" : "people"}
          </p>
          {/* Always beside the other tabs on desktop; only on Plan on phones. */}
          <div className={onPlan ? "" : "max-lg:hidden"}>
            <ItineraryTab
              tripId={tripId}
              itinerary={itinerary || []}
              days={days}
              day={day}
              onDayChange={changeDay}
              places={places}
              selectedId={selectedId}
              onSelect={handleStopClick}
              onEdit={setEditing}
              travelers={travelers}
              cost={
                estimatedTotal > 0
                  ? {
                      each: Math.round(estimatedTotal / travelers),
                      total: estimatedTotal,
                      unpicked,
                      budgetLeft: trip.budgetCap ? trip.budgetCap - estimatedTotal : null,
                    }
                  : null
              }
              readOnly={readOnly}
              currency={trip.currency}
            />
          </div>
        </aside>

        {/* PLACES */}
        <TabsContent value="pois" className={panel}>
          <PoisTab tripId={tripId} pois={pois || []} readOnly={readOnly} />
        </TabsContent>

        {/* STAYS */}
        <TabsContent value="stays" className={panel}>
          <StaysTab
            stays={stays || []}
            cityStops={cityStops || []}
            tripNights={nights}
            travelers={trip?.totalTravelers || 1}
            onSetNights={(stay, n) => setStayNights.mutate({ stay, nights: n })}
            isSetting={setStayNights.isPending}
            readOnly={readOnly}
          />
        </TabsContent>

        {/* TRAVEL */}
        <TabsContent value="transport" className={panel}>
          <TransportTab
            options={transportOptions || []}
            cityStops={cityStops || []}
            travelers={trip?.totalTravelers || 1}
            onToggle={(opt, picked) => toggleTransport.mutate({ option: opt, picked })}
            isToggling={toggleTransport.isPending}
            readOnly={readOnly}
          />
        </TabsContent>

        {/* MONEY */}
        <TabsContent value="budget" className={panel}>
          <BudgetTab
            tripId={tripId}
            trip={trip}
            itinerary={itinerary || []}
            cityStops={cityStops || []}
            members={(members || []) as TripMemberWithUser[]}
            isLoadingItinerary={isLoadingItinerary}
            readOnly={readOnly}
          />
        </TabsContent>

        {/* CREW */}
        <TabsContent value="members" className={panel}>
          <MembersTab
            tripId={tripId}
            trip={trip}
            members={(members || []) as TripMemberWithUser[]}
            isLoadingMembers={isLoadingMembers}
          />
        </TabsContent>
      </Tabs>

      <ItineraryItemDialog
        tripId={tripId}
        isOpen={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        editingItem={editing === "new" ? null : editing}
        defaultDay={day === "all" ? days[0]?.day : day}
      />
    </>
  );
};

export default TripDetail;
