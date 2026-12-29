import { differenceInCalendarDays, startOfToday } from "date-fns";
import { Link } from "react-router-dom";
import { money } from "@/lib/utils";

type PosterTrip = {
  id: string;
  title: string;
  startDate: string;
  endDate: string;
  formattedStartDate?: string;
  days?: number;
  membersCount?: number;
  totalTravelers?: number | null;
  budgetCap?: number | null;
  currency?: string | null;
};

const when = (trip: PosterTrip) => {
  if (new Date(trip.endDate) < startOfToday()) return "Done"; // still on during its last day
  const d = differenceInCalendarDays(new Date(trip.startDate), new Date());
  return d > 0 ? `In ${d} ${d === 1 ? "day" : "days"}` : "On now";
};

// A trip as a road sign standing on the map, with the details below it.
const TripPoster = ({ trip }: { trip: PosterTrip }) => (
  <Link
    to={`/my-trips/${trip.id}`}
    className="flex h-full flex-col overflow-hidden rounded-xl border border-border bg-card transition-shadow hover:shadow-[0_8px_24px_hsl(var(--foreground)/0.12)]"
  >
    <div className="terrain flex min-h-40 flex-1 items-end p-4 pt-12">
      <div className="sign max-w-full px-4 pb-2.5 pt-3">
        <div className="break-words text-2xl font-black leading-[1.05] tracking-tight">{trip.title}</div>
        <div className="mt-1 font-semibold">{when(trip)}</div>
      </div>
    </div>
    <div className="flex flex-wrap justify-between gap-x-3 px-4 py-3 text-[15px] font-semibold sm:text-base">
      <span>{trip.formattedStartDate || trip.startDate}, {trip.days || 0} days</span>
      <span>{Math.max(trip.totalTravelers || 0, trip.membersCount || 1)} going</span>
      <span>{trip.budgetCap ? money(trip.budgetCap, trip.currency || "INR") : "No budget"}</span>
    </div>
  </Link>
);

export default TripPoster;
