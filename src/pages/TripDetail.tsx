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
import {
  ArrowLeft,
  Share2,
  Copy,
  Check,
  FileText,
} from "lucide-react";
import { format, differenceInDays } from "date-fns";
import { money } from "@/lib/utils";
import { tripColor } from "@/lib/tripColor";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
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
import { useState } from "react";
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
import PoisTab from "@/components/trip-details/PoisTab";
import BudgetTab from "@/components/trip-details/BudgetTab";
import MembersTab from "@/components/trip-details/MembersTab";
import StaysTab from "@/components/trip-details/StaysTab";
import TransportTab from "@/components/trip-details/TransportTab";
import { useTripBudget, estimateUnpicked } from "@/hooks/useTripBudget";

const TripDetail = () => {
  // Route is /my-trips/:tripId, so the param is always present.
  const { tripId } = useParams() as { tripId: string };
  const navigate = useNavigate();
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
  const duration = differenceInDays(endDate, startDate) + 1;
  const travelers = Math.max(1, trip.totalTravelers || 1);
  const unpicked = estimateUnpicked(stays || [], transportOptions || [], cityStops || [], travelers);
  const estimatedTotal = budgetData.totalSpent + unpicked;

  return (
    <div className="min-h-screen bg-background">
      {/* Poster header: the trip's own colour, the name big, the per-person cost as a sticker */}
      <header className="text-background" style={{ background: tripColor(trip.id) }}>
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-10 sm:pb-12">
          <div className="flex items-center justify-between gap-3 font-mono text-[11px] uppercase tracking-wider">
            <Link to="/dashboard" className="inline-flex items-center gap-1.5 opacity-80 hover:opacity-100">
              <ArrowLeft className="w-3.5 h-3.5" /> Trips
            </Link>
            {isLive && (
              <span className="inline-flex items-center gap-1.5" title="Changes by trip members appear here live">
                <span className="w-1.5 h-1.5 rounded-full bg-mustard" /> live
              </span>
            )}
          </div>
          <h1 className="mt-5 font-display font-extrabold uppercase tracking-tighter leading-[0.9] text-[44px] sm:text-7xl lg:text-8xl break-words">
            {trip.title}
          </h1>
          <p className="mt-3 nums text-xs sm:text-sm opacity-90">
            {format(startDate, "EEE d MMM")} – {format(endDate, "EEE d MMM yyyy")} · {duration} days ·{" "}
            {travelers} {travelers === 1 ? "person" : "people"}
            {trip.budgetCap ? ` · budget ${money(trip.budgetCap, trip.currency)}` : ""}
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            {!readOnly && (
              <button
                type="button"
                onClick={() => setShareOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-background/70 px-3.5 h-9 text-sm font-semibold hover:bg-background/10"
              >
                <Share2 className="w-4 h-4" /> {linkEnabled ? "Shared" : "Share"}
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate(`/my-trips/${tripId}/summary`)}
              className="inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-background/70 px-3.5 h-9 text-sm font-semibold hover:bg-background/10"
            >
              <FileText className="w-4 h-4" /> PDF
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-12">
        {estimatedTotal > 0 && (
          <div className="-mt-6 mb-2 flex flex-wrap items-center gap-2">
            <span className="sticker bg-mustard text-foreground text-xl sm:text-2xl -rotate-2 border-[1.5px] border-foreground">
              {money(Math.round(estimatedTotal / travelers), trip.currency)} each
            </span>
            {trip.budgetCap ? (
              <span
                className={`sticker text-sm font-semibold rotate-2 border-[1.5px] border-foreground ${
                  estimatedTotal > trip.budgetCap ? "bg-coral-light" : "bg-card"
                }`}
              >
                {estimatedTotal > trip.budgetCap
                  ? `${money(estimatedTotal - trip.budgetCap, trip.currency)} over`
                  : `${money(trip.budgetCap - estimatedTotal, trip.currency)} under`}
              </span>
            ) : null}
            <p className="basis-full mt-1 text-xs text-muted-foreground">
              Estimate · {money(estimatedTotal, trip.currency)} for the group
              {unpicked > 0 &&
                ` · includes ~${money(unpicked, trip.currency)} for the cheapest stays and travel you haven't picked yet`}
            </p>
          </div>
        )}
        {!(estimatedTotal > 0) && <div className="h-8" />}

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
                      className="text-xs"
                      onFocus={(e) => e.currentTarget.select()}
                    />
                    <Button
                      type="button"
                      size="sm"
                      className="btn-coral flex-shrink-0"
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

        {/* Tabs */}
        <Tabs defaultValue="itinerary" className="w-full">
          <div className="sticky top-14 sm:top-16 z-30 -mx-4 px-4 sm:mx-0 sm:px-0 py-3 mb-4 bg-background">
            <TabsList className="flex w-full sm:w-auto sm:inline-flex justify-start gap-0 sm:gap-1 overflow-x-auto [scrollbar-width:none]">
              <TabsTrigger value="itinerary" className="flex-1 sm:flex-none px-2 sm:px-5 text-[13px] sm:text-sm">
                Plan
              </TabsTrigger>
              <TabsTrigger value="pois" className="flex-1 sm:flex-none px-2 sm:px-5 text-[13px] sm:text-sm">
                Map
              </TabsTrigger>
              <TabsTrigger value="stays" className="flex-1 sm:flex-none px-2 sm:px-5 text-[13px] sm:text-sm">
                Stays
              </TabsTrigger>
              <TabsTrigger value="transport" className="flex-1 sm:flex-none px-2 sm:px-5 text-[13px] sm:text-sm">
                Travel
              </TabsTrigger>
              <TabsTrigger value="budget" className="flex-1 sm:flex-none px-2 sm:px-5 text-[13px] sm:text-sm">
                Money
              </TabsTrigger>
              <TabsTrigger value="members" className="flex-1 sm:flex-none px-2 sm:px-5 text-[13px] sm:text-sm">
                Crew
              </TabsTrigger>
            </TabsList>
          </div>

          {/* ITINERARY TAB */}
          <TabsContent value="itinerary" className="mt-0">
            <ItineraryTab
              tripId={tripId}
              itinerary={itinerary || []}
              pois={pois || []}
              readOnly={readOnly}
              currency={trip.currency}
            />
          </TabsContent>

          {/* POIS TAB */}
          <TabsContent value="pois" className="mt-0">
            <PoisTab tripId={tripId} pois={pois || []} readOnly={readOnly} />
          </TabsContent>

          {/* STAYS TAB */}
          <TabsContent value="stays" className="mt-0">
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

          {/* TRANSPORT TAB */}
          <TabsContent value="transport" className="mt-0">
            <TransportTab
              options={transportOptions || []}
              cityStops={cityStops || []}
              travelers={trip?.totalTravelers || 1}
              onToggle={(opt, picked) => toggleTransport.mutate({ option: opt, picked })}
              isToggling={toggleTransport.isPending}
              readOnly={readOnly}
            />
          </TabsContent>

          {/* BUDGET TAB */}
          <TabsContent value="budget" className="mt-0">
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

          {/* MEMBERS TAB */}
          <TabsContent value="members" className="mt-0">
            <MembersTab
              tripId={tripId}
              trip={trip}
              members={(members || []) as TripMemberWithUser[]}
              isLoadingMembers={isLoadingMembers}
            />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
};

export default TripDetail;