// src/components/trip-details/ItineraryTab.tsx

import { useState } from "react";
import { format } from "date-fns";
import { Pencil, Trash2, Plus, List, Map, PiggyBank, Shuffle } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { generateTripPlan } from "@/services/trip.service";
import { ToastAction } from "@/components/ui/toast";
import { Tables } from "@/integrations/supabase/types";
import { money } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { useDeleteItineraryItem } from "@/services/itinerary.service";
import { ItineraryItemDialog } from "@/components/trip-details/ItineraryItemDialog";
import DayMapView from "@/components/trip-details/DayMapView";

type ItineraryItem = Tables<"ItineraryItem">;

interface ItineraryTabProps {
  tripId: string;
  itinerary: ItineraryItem[];
  pois: Tables<"Poi">[];
  readOnly?: boolean;
  currency?: string;
}

type RedoResult = { removed: ItineraryItem[]; added: ItineraryItem[]; before: number; after: number };

const ItineraryTab: React.FC<ItineraryTabProps> = ({
  tripId,
  itinerary,
  pois,
  readOnly = false,
  currency = "INR",
}) => {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  // "all" while the whole trip is being redone, else the day being redone.
  const [redoing, setRedoing] = useState<string | null>(null);

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["itinerary", tripId] });
    queryClient.invalidateQueries({ queryKey: ["pois", tripId] });
  };

  const undo = async ({ removed, added }: RedoResult) => {
    const { error } = await supabase.from("ItineraryItem").delete().in("id", added.map((i) => i.id));
    const { error: restoreError } = removed.length
      ? await supabase.from("ItineraryItem").insert(removed)
      : { error: null };
    refresh();
    toast(error || restoreError
      ? { title: "Couldn't fully undo", description: (error || restoreError)?.message, variant: "destructive" }
      : { title: "Restored your previous plan" });
  };

  const redo = async (days: string[], cheaper: boolean, key: string) => {
    setRedoing(key);
    const { data, error } = await generateTripPlan(tripId, { mode: "redo", days, cheaper });
    setRedoing(null);
    if (error || !data?.success) {
      toast({ title: "Couldn't redo the plan", description: error || data?.error, variant: "destructive" });
      return;
    }
    refresh();
    const result = data as RedoResult;
    toast({
      title: cheaper ? "Cheaper plan ready" : "New ideas ready",
      duration: 15000, // time to reach Undo
      description: `Activities now about ${money(result.after, currency)} per person (was ${money(result.before, currency)}).`,
      action: (
        <ToastAction altText="Undo" onClick={() => undo(result)}>
          Undo
        </ToastAction>
      ),
    });
  };

  const allDays = [...new Set(itinerary.map((i) => i.day.slice(0, 10)))];
  const deleteItineraryMutation = useDeleteItineraryItem(tripId);

  const [isItineraryModalOpen, setIsItineraryModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ItineraryItem | null>(null);
  const [viewMode, setViewMode] = useState<"list" | "map">("list");

  const handleOpenItineraryModal = (item: ItineraryItem | null = null) => {
    setEditingItem(item);
    setIsItineraryModalOpen(true);
  };

  const handleDeleteItineraryItem = (itemId: string, title: string) => {
    if (
      !confirm(
        `Are you sure you want to delete the itinerary item: "${title}"?`
      )
    )
      return;

    deleteItineraryMutation.mutate(itemId, {
      onSuccess: () => {
        toast({
          title: "Removed from the plan",
        });
      },
      onError: (e) => {
        toast({
          title: "Error",
          description: `Failed to delete item: ${e.message}`,
          variant: "destructive",
        });
      },
    });
  };

  const fmtTime = (t: string | null) => (t ? format(new Date(t), "HH:mm") : "");
  const days = allDays.map((d) => ({ d, items: itinerary.filter((i) => i.day.slice(0, 10) === d) }));
  const pill = (on: boolean) =>
    `inline-flex items-center gap-1 rounded-full px-3 h-8 text-sm font-semibold transition-colors ${
      on ? "bg-foreground text-background" : "hover:bg-secondary"
    }`;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-full border-[1.5px] border-foreground bg-card p-0.5">
          <button type="button" className={pill(viewMode === "list")} onClick={() => setViewMode("list")}>
            <List className="w-4 h-4" /> List
          </button>
          <button type="button" className={pill(viewMode === "map")} onClick={() => setViewMode("map")}>
            <Map className="w-4 h-4" /> Map
          </button>
        </div>
        {!readOnly && (
          <div className="flex gap-2">
            {allDays.length > 0 && (
              <Button variant="secondary" disabled={redoing !== null} onClick={() => redo(allDays, true, "all")}>
                <PiggyBank />
                {redoing === "all" ? "Finding cheaper…" : "Make it cheaper"}
              </Button>
            )}
            <Button onClick={() => handleOpenItineraryModal()}>
              <Plus /> Add
            </Button>
          </div>
        )}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">Prices are AI estimates. Check them before you book.</p>

      <div className="mt-5 space-y-5">
        {viewMode === "map" ? (
          <div className="rounded-2xl border-[1.5px] border-foreground overflow-hidden bg-card p-3">
            <DayMapView tripId={tripId} itinerary={itinerary || []} pois={pois} />
          </div>
        ) : days.length === 0 ? (
          <div className="rounded-2xl border-[1.5px] border-dashed border-foreground/40 p-8 text-center">
            <p className="font-display font-extrabold text-2xl">No plan yet</p>
            <p className="mt-1 text-muted-foreground">Add stops yourself, or generate a plan when you create a trip.</p>
          </div>
        ) : (
          days.map(({ d, items }, n) => (
            <section key={d} className="rounded-2xl border-[1.5px] border-foreground bg-card overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-3 border-b-[1.5px] border-foreground">
                <h3 className="font-mono text-xs uppercase tracking-wider">
                  <span className="font-display font-extrabold text-base normal-case tracking-tight mr-2">Day {n + 1}</span>
                  {format(new Date(d), "EEE d MMM")}
                </h3>
                {!readOnly && (
                  <div className="flex gap-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-8"
                      disabled={redoing !== null}
                      onClick={() => redo([d], true, d)}
                      title="Rewrite this day's activities to cost less"
                    >
                      <PiggyBank /> {redoing === d ? "Working…" : "Cheaper"}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-8"
                      disabled={redoing !== null}
                      onClick={() => redo([d], false, d)}
                      title="Swap this day's activities for different ones"
                    >
                      <Shuffle /> New ideas
                    </Button>
                  </div>
                )}
              </div>
              <ul className="divide-y-[1.5px] divide-dashed divide-foreground/20">
                {items.map((item) => (
                  <li key={item.id} className="group grid grid-cols-[3.25rem_1fr_auto] sm:grid-cols-[4.5rem_1fr_auto] gap-x-3 px-4 sm:px-5 py-3.5">
                    <div className="nums text-xs pt-1 text-muted-foreground">
                      {fmtTime(item.startTime)}
                      {item.endTime && <span className="hidden sm:inline"> –{fmtTime(item.endTime)}</span>}
                    </div>
                    <div className="min-w-0">
                      <h4 className="font-semibold text-base leading-snug break-words">{item.title}</h4>
                      {item.notes && <p className="mt-0.5 text-sm text-muted-foreground break-words">{item.notes}</p>}
                      <div className="mt-1.5 flex items-center gap-1">
                        <span className="stamp text-[10px] rotate-0 text-muted-foreground">{item.kind.toLowerCase()}</span>
                        {!readOnly && (
                          <span className="ml-1 flex sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition-opacity">
                            <Button variant="ghost" size="icon" className="h-7 w-7" aria-label={`Edit ${item.title}`} onClick={() => handleOpenItineraryModal(item)}>
                              <Pencil className="!size-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7"
                              aria-label={`Delete ${item.title}`}
                              onClick={() => handleDeleteItineraryItem(item.id, item.title)}
                              disabled={deleteItineraryMutation.isPending}
                            >
                              <Trash2 className="!size-3.5 text-destructive" />
                            </Button>
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="nums text-sm text-right pt-0.5">
                      {item.cost == null ? (
                        ""
                      ) : item.cost === 0 ? (
                        "free"
                      ) : (
                        <>
                          {money(item.cost, currency)}
                          <div className="text-[11px] text-muted-foreground">{item.isPerPerson ? "each" : "group"}</div>
                        </>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
      </div>

      <ItineraryItemDialog
        tripId={tripId}
        isOpen={isItineraryModalOpen}
        onOpenChange={(open) => {
          setIsItineraryModalOpen(open);
          if (!open) setEditingItem(null);
        }}
        editingItem={editingItem}
      />
    </>
  );
};

export default ItineraryTab;