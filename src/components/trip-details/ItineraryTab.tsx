// src/components/trip-details/ItineraryTab.tsx

import { useState } from "react";
import { format } from "date-fns";
import { Clock, Pencil, Trash2, Plus, List, Map, PiggyBank, Shuffle } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { generateTripPlan } from "@/services/trip.service";
import { ToastAction } from "@/components/ui/toast";
import { Tables } from "@/integrations/supabase/types";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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
    const money = (n: number) => `${currency} ${Math.round(n).toLocaleString()}`;
    toast({
      title: cheaper ? "Cheaper plan ready" : "New ideas ready",
      duration: 15000, // time to reach Undo
      description: `Activities now about ${money(result.after)} per person (was ${money(result.before)}).`,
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
          title: "Item Deleted",
          description: "Itinerary item successfully removed.",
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

  return (
    <>
      <Card className="border-0 bg-card">
        <CardHeader className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <CardTitle>Trip Itinerary</CardTitle>
            <CardDescription>
              Your day-by-day plan. Prices are AI estimates; check them before you book.
            </CardDescription>
          </div>
          <div className="flex flex-col sm:flex-row gap-2 w-full md:w-auto">
            <div className="flex rounded-lg bg-muted p-1 w-full sm:w-auto">
              <Button
                size="sm"
                variant={viewMode === "list" ? "default" : "ghost"}
                className={`flex-1 sm:flex-none ${viewMode === "list" ? "" : "text-muted-foreground"}`}
                onClick={() => setViewMode("list")}
              >
                <List className="w-4 h-4 mr-1" />
                List
              </Button>
              <Button
                size="sm"
                variant={viewMode === "map" ? "default" : "ghost"}
                className={`flex-1 sm:flex-none ${viewMode === "map" ? "" : "text-muted-foreground"}`}
                onClick={() => setViewMode("map")}
              >
                <Map className="w-4 h-4 mr-1" />
                Map
              </Button>
            </div>
            {!readOnly && allDays.length > 0 && (
              <Button
                size="sm"
                variant="outline"
                className="w-full md:w-auto"
                disabled={redoing !== null}
                onClick={() => redo(allDays, true, "all")}
              >
                <PiggyBank className="w-4 h-4 mr-2" />
                {redoing === "all" ? "Finding cheaper options..." : "Make it cheaper"}
              </Button>
            )}
            {!readOnly && (
              <Button
                size="sm"
                className="btn-hero w-full md:w-auto"
                onClick={() => handleOpenItineraryModal()}
              >
                <Plus className="w-4 h-4 mr-2" />
                Add Item
              </Button>
            )}
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          {viewMode === "map" ? (
            <DayMapView tripId={tripId} itinerary={itinerary || []} pois={pois} />
          ) : (
          itinerary && itinerary.length > 0 ? (
            itinerary.map((item, index) => {
              const dayKey = item.day.slice(0, 10);
              const firstOfDay = index === 0 || itinerary[index - 1].day.slice(0, 10) !== dayKey;
              return (
              <div key={item.id}>
              {firstOfDay && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2 mb-4">
                  <h3 className="font-bold">{format(new Date(item.day), "EEEE, MMM d")}</h3>
                  {!readOnly && (
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={redoing !== null}
                        onClick={() => redo([dayKey], true, dayKey)}
                        title="Cheaper: rewrite this day's activities to cost less"
                      >
                        <PiggyBank className="w-4 h-4 mr-1" />
                        {redoing === dayKey ? "Working..." : "Cheaper"}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={redoing !== null}
                        onClick={() => redo([dayKey], false, dayKey)}
                        title="New ideas: swap this day's activities for different ones"
                      >
                        <Shuffle className="w-4 h-4 mr-1" />
                        New ideas
                      </Button>
                    </div>
                  )}
                </div>
              )}
              <div
                className="flex gap-4 group"
              >
                {/* Timeline icon + line */}
                <div className="flex flex-col items-center">
                  <div className="w-10 h-10 md:w-12 md:h-12 rounded-lg bg-muted flex-shrink-0 flex items-center justify-center">
                    <Clock className="w-5 h-5 md:w-6 md:h-6 text-primary" />
                  </div>
                  {index < itinerary.length - 1 && (
                    <div className="w-px flex-1 bg-border" />
                  )}
                </div>

                {/* Content + actions */}
                <div className="pb-6 w-full flex flex-col gap-2 sm:flex-row sm:justify-between sm:items-start">
                  {/* Text content */}
                  <div className="space-y-1">
                    {item.startTime && (
                      <p className="text-xs sm:text-sm text-muted-foreground">
                        {format(new Date(item.startTime), "h:mm a")}
                        {item.endTime ? ` – ${format(new Date(item.endTime), "h:mm a")}` : ""}
                      </p>
                    )}
                    <h4 className="font-semibold text-base sm:text-lg text-foreground break-words">
                      {item.title}
                    </h4>
                    {item.notes && (
                      <p className="text-sm text-muted-foreground break-words">
                        {item.notes}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-2 mt-1 sm:mt-2">
                      <Badge variant="outline">{item.kind}</Badge>
                      {item.cost != null && (
                        <span className="text-xs text-muted-foreground">
                          {item.cost === 0
                            ? "Free"
                            : `${currency} ${item.cost.toLocaleString()}${item.isPerPerson ? " per person" : " for the group"}`}
                          {" · est."}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Action buttons */}
                  {!readOnly && (
                  <div className="flex space-x-2 justify-start mt-2 sm:mt-0
                                  opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleOpenItineraryModal(item)}
                    >
                      <Pencil className="w-4 h-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() =>
                        handleDeleteItineraryItem(item.id, item.title)
                      }
                      disabled={deleteItineraryMutation.isPending}
                    >
                      <Trash2 className="w-4 h-4 text-destructive" />
                    </Button>
                  </div>
                  )}
                </div>
              </div>
              </div>
              );
            })
          ) : (
            <p className="text-muted-foreground text-center">
              No itinerary items found for this trip.
            </p>
          )
          )}
        </CardContent>
      </Card>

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