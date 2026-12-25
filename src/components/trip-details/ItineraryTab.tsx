// src/components/trip-details/ItineraryTab.tsx

import { useState } from "react";
import { format } from "date-fns";
import { Pencil, Trash2 } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { generateTripPlan } from "@/services/trip.service";
import { ToastAction } from "@/components/ui/toast";
import { Tables } from "@/integrations/supabase/types";
import { cn, money } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { useDeleteItineraryItem } from "@/services/itinerary.service";
import DayPicker, { type TripDay } from "@/components/trip-details/DayPicker";

type ItineraryItem = Tables<"ItineraryItem">;

interface ItineraryTabProps {
  tripId: string;
  itinerary: ItineraryItem[];
  days: TripDay[];
  day: string; // the open day (yyyy-MM-dd), or "all"
  onDayChange: (day: string) => void;
  /** Where each stop is, by item id. Stops without a known location are missing. */
  places: Map<string, Tables<"Poi">>;
  selectedId: string | null;
  onSelect: (itemId: string) => void;
  onEdit: (item: ItineraryItem | "new") => void;
  travelers: number;
  cost: { each: number; total: number; unpicked: number; budgetLeft: number | null } | null;
  readOnly?: boolean;
  currency?: string;
}

type RedoResult = { removed: ItineraryItem[]; added: ItineraryItem[]; before: number; after: number };

const ItineraryTab: React.FC<ItineraryTabProps> = ({
  tripId,
  itinerary,
  days,
  day,
  onDayChange,
  places,
  selectedId,
  onSelect,
  onEdit,
  travelers,
  cost,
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

  const plannedDays = [...new Set(itinerary.map((i) => i.day.slice(0, 10)))];
  const deleteItineraryMutation = useDeleteItineraryItem(tripId);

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
  const shown = days
    .map(({ day: d, city }, i) => ({ d, city, n: i + 1, items: itinerary.filter((it) => it.day.slice(0, 10) === d) }))
    .filter(({ d }) => day === "all" || day === d);
  const eachOn = (items: ItineraryItem[]) =>
    items.reduce((sum, i) => sum + (i.cost || 0) / (i.isPerPerson ? 1 : travelers), 0);

  return (
    <div className="space-y-5">
      <div className="lg:hidden">
        <DayPicker days={days} value={day} onChange={onDayChange} />
      </div>

      {cost && (
        <div>
          <div
            className={cn(
              "flex flex-wrap items-center justify-between gap-x-2 gap-y-3 rounded-lg px-4 py-3.5 text-primary-foreground",
              cost.budgetLeft != null && cost.budgetLeft < 0 ? "bg-warning" : "bg-primary"
            )}
          >
            <div>
              <strong className="block whitespace-nowrap text-2xl font-black sm:text-[27px] leading-tight tracking-tight">
                {money(cost.each, currency)}
                {travelers > 1 && " each"}
              </strong>
              {cost.budgetLeft != null && (
                <span className="block text-[15px] font-semibold leading-tight sm:text-base">
                  {money(Math.abs(cost.budgetLeft), currency)} {cost.budgetLeft < 0 ? "over" : "under"} budget
                </span>
              )}
            </div>
            {!readOnly && plannedDays.length > 0 && (
              <Button
                variant="outline"
                className="border-transparent px-3 sm:px-4"
                disabled={redoing !== null}
                onClick={() => redo(plannedDays, true, "all")}
              >
                {redoing === "all" ? "Finding cheaper…" : "Make it cheaper"}
              </Button>
            )}
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            AI estimate, {money(cost.total, currency)} for {travelers === 1 ? "one person" : `${travelers} people`}
            {cost.unpicked > 0 &&
              `, including ${money(cost.unpicked, currency)} for the cheapest stays and travel you haven't picked yet`}
            . Check prices before you book.
          </p>
        </div>
      )}

      {plannedDays.length === 0 ? (
        <div className="rounded-lg border-[1.5px] border-dashed border-input p-8 text-center">
          <p className="text-2xl font-black">No plan yet</p>
          <p className="mt-1 text-muted-foreground">Add stops yourself, or generate a plan when you create a trip.</p>
        </div>
      ) : (
        shown.map(({ d, city, n, items }) => {
          const date = new Date(`${d}T12:00:00`);
          const onMap = items.filter((i) => places.has(i.id));
          return (
            <section key={d} className="scroll-mt-24">
              <h2 className="text-2xl font-black leading-tight tracking-tight">
                {day === "all" ? (
                  <button type="button" className="text-left underline-offset-4 hover:underline" onClick={() => onDayChange(d)}>
                    {format(date, "EEEE")}
                    {city && ` in ${city}`}
                  </button>
                ) : (
                  <>
                    {format(date, "EEEE")}
                    {city && ` in ${city}`}
                  </>
                )}
              </h2>
              <p className="text-[15px] text-muted-foreground">
                Day {n}, {format(date, "d MMMM")}
                {eachOn(items) > 0 && `, ${money(Math.round(eachOn(items)), currency)} each`}
              </p>
              {items.length > 0 && day !== "all" && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {!readOnly && (
                    <>
                      <Button
                        variant="outline"
                        disabled={redoing !== null}
                        onClick={() => redo([d], false, d)}
                        title="Swap this day's activities for different ones"
                      >
                        {redoing === d ? "Working…" : "New ideas"}
                      </Button>
                      <Button
                        variant="outline"
                        disabled={redoing !== null}
                        onClick={() => redo([d], true, d)}
                        title="Rewrite this day's activities to cost less"
                      >
                        Cheaper
                      </Button>
                    </>
                  )}
                  {onMap.length > 0 && (
                    <Button asChild variant="outline">
                      <a
                        href={`https://www.google.com/maps/dir/${onMap
                          .map((i) => `${places.get(i.id)!.lat},${places.get(i.id)!.lng}`)
                          .join("/")}`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Directions
                      </a>
                    </Button>
                  )}
                </div>
              )}
              {items.length === 0 && <p className="mt-2 text-muted-foreground">Nothing planned for this day yet.</p>}
              <ol className="mt-4">
                {items.map((item, i) => {
                  const mapped = places.has(item.id);
                  const on = item.id === selectedId;
                  return (
                    <li
                      key={item.id}
                      id={`stop-${item.id}`}
                      className="group relative grid scroll-my-32 grid-cols-[30px_minmax(0,1fr)_auto] gap-x-3.5 pb-4"
                    >
                      {i < items.length - 1 && (
                        <span aria-hidden="true" className="absolute bottom-0 left-[13px] top-4 h-full w-1 bg-route" />
                      )}
                      <span
                        aria-hidden="true"
                        className={cn(
                          "relative grid h-[30px] w-[30px] place-items-center rounded-full border-[3px] text-[15px] font-bold",
                          on
                            ? "border-foreground bg-foreground text-background"
                            : mapped
                              ? "border-route bg-route text-route-foreground"
                              : "border-route bg-card text-foreground"
                        )}
                      >
                        {i + 1}
                      </span>
                      <div className="min-w-0 pt-0.5">
                        <h3 className="break-words text-[17px] font-bold leading-tight">
                          {mapped && day !== "all" ? (
                            // Stretched over the row, so the whole stop is the target.
                            <button
                              type="button"
                              className="text-left before:absolute before:inset-0 hover:underline underline-offset-4"
                              aria-pressed={on}
                              onClick={() => onSelect(item.id)}
                            >
                              {item.title}
                            </button>
                          ) : (
                            item.title
                          )}
                        </h3>
                        <p className="mt-0.5 break-words text-[15px] leading-snug text-muted-foreground">
                          {fmtTime(item.startTime)}
                          {item.endTime && ` to ${fmtTime(item.endTime)}`}
                          {item.startTime && item.notes && ". "}
                          {item.notes}
                        </p>
                      </div>
                      <div className="flex flex-col items-end pt-0.5 font-bold tabular-nums">
                        {item.cost != null && (
                          <span>
                            {item.cost === 0 ? "Free" : money(item.cost, currency)}
                            {item.cost > 0 && !item.isPerPerson && travelers > 1 && (
                              <span className="block text-right text-sm font-normal text-muted-foreground">group</span>
                            )}
                          </span>
                        )}
                        {!readOnly && (
                          <span className="relative -mr-2.5 flex transition-opacity focus-within:opacity-100 lg:opacity-0 lg:group-hover:opacity-100">
                            <Button variant="ghost" size="icon" className="h-9 w-9" aria-label={`Edit ${item.title}`} onClick={() => onEdit(item)}>
                              <Pencil />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-9 w-9 text-destructive"
                              aria-label={`Delete ${item.title}`}
                              onClick={() => handleDeleteItineraryItem(item.id, item.title)}
                              disabled={deleteItineraryMutation.isPending}
                            >
                              <Trash2 />
                            </Button>
                          </span>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
              {day !== "all" && onMap.length > 0 && onMap.length < items.length && (
                <p className="text-sm text-muted-foreground">Stops with an outlined number aren't on the map.</p>
              )}
            </section>
          );
        })
      )}
      {!readOnly && (
        <Button size="lg" className="w-full lg:hidden" onClick={() => onEdit("new")}>
          Add a stop
        </Button>
      )}
    </div>
  );
};

export default ItineraryTab;
