import { Link } from "react-router-dom";
import { money } from "@/lib/utils";
import { tripColor } from "@/lib/tripColor";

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
  if (new Date(trip.endDate).getTime() < Date.now()) return "done";
  const d = Math.ceil((new Date(trip.startDate).getTime() - Date.now()) / 86_400_000);
  return d > 0 ? `in ${d} ${d === 1 ? "day" : "days"}` : "on now";
};

// A trip as a ticket: its own colour on top, the details on the stub.
const TripPoster = ({ trip }: { trip: PosterTrip }) => (
  <Link
    to={`/my-trips/${trip.id}`}
    className="group block h-full rounded-2xl border-[1.5px] border-foreground overflow-hidden bg-card transition-transform hover:-translate-y-0.5"
  >
    <div className="px-5 pt-4 pb-6 text-background" style={{ background: tripColor(trip.id) }}>
      <div className="flex justify-between gap-3 font-mono text-[11px] uppercase tracking-wider opacity-80">
        <span>{trip.formattedStartDate || trip.startDate}</span>
        <span>{when(trip)}</span>
      </div>
      <div className="mt-3 font-display font-extrabold text-3xl leading-none tracking-tighter uppercase break-words">
        {trip.title}
      </div>
    </div>
    <div className="tear px-5 py-3 flex justify-between gap-3 nums text-xs">
      <span>{trip.days || 0} days</span>
      <span>{Math.max(trip.totalTravelers || 0, trip.membersCount || 1)} going</span>
      <span>{trip.budgetCap ? money(trip.budgetCap, trip.currency || "INR") : "no budget"}</span>
    </div>
  </Link>
);

export default TripPoster;
