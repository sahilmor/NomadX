import { useState, useEffect } from "react";
import { Plus } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { getOrCreateUserProfile } from "@/services/user.service";
import { getUpcomingTrips, getUserTrips } from "@/services/trip.service";
import { getUserTotalExpenses } from "@/services/expense.service";
import LoadingSpinner from "@/components/LoadingSpinner";
import { money } from "@/lib/utils";
import TripPoster from "@/components/TripPoster";
import { useFriends } from "@/services/user.service";

const Dashboard = () => {
  const { user, isLoading: authLoading } = useAuth();
  const { data: friends, isLoading: isLoadingFriends } = useFriends(
    user?.id || "",
  );
  const [loading, setLoading] = useState(true);
  const [upcomingTrips, setUpcomingTrips] = useState<any[]>([]);
  const [allTrips, setAllTrips] = useState<any[]>([]);
  const [stats, setStats] = useState<{
    activeTrips: number;
    totalSaved: number;
    currency: string | null;
    countriesPlanned: number;
  }>({
    activeTrips: 0,
    totalSaved: 0,
    currency: "INR",
    countriesPlanned: 0,
  });
  const [userName, setUserName] = useState("");
  const [destination, setDestination] = useState("");
  const navigate = useNavigate();
  const startTrip = (title: string) =>
    title.trim() && navigate("/trip/new", { state: { title: title.trim() } });

  useEffect(() => {
    const fetchDashboardData = async () => {
      if (!user || authLoading) return;

      try {
        setLoading(true);

        const profileResult = await getOrCreateUserProfile(
          user.id,
          user.email || "",
          user.user_metadata?.full_name,
        );
        if (profileResult.data) {
          setUserName(
            profileResult.data.name ||
              user.user_metadata?.full_name ||
              "Traveler",
          );
        } else {
          setUserName(user.user_metadata?.full_name || "Traveler");
        }

        const [allTripsResult, upcomingTripsResult] = await Promise.all([
          getUserTrips(user.id),
          getUpcomingTrips(user.id),
        ]);

        if (allTripsResult.data) {
          setUpcomingTrips(upcomingTripsResult.data || []);
        }

        const allTrips = allTripsResult.data || [];
        setAllTrips(allTrips);
        const activeTrips = allTrips.length;

        const expensesResult = await getUserTotalExpenses(user.id);
        const totalExpenses = expensesResult.total || 0;
        const totalBudget = allTrips.reduce(
          (sum, trip) => sum + (trip.budgetCap || 0),
          0,
        );
        const totalSaved = Math.max(0, totalBudget - totalExpenses);

        // Budgets in different currencies can't be summed into one number.
        const currencies = Array.from(
          new Set(allTrips.map((t) => t.currency || "INR")),
        );
        setStats({
          activeTrips,
          totalSaved,
          currency: currencies.length > 1 ? null : currencies[0] || "INR",
          countriesPlanned: activeTrips,
        });
      } catch (error) {
        console.error("Error fetching dashboard data:", error);
      } finally {
        setLoading(false);
      }
    };

    if (!authLoading) {
      fetchDashboardData();
    }
  }, [user, authLoading]);

  if (authLoading || loading || isLoadingFriends) {
    return (
      <div className="min-h-screen bg-background">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <LoadingSpinner fullscreen text="Loading dashboard..." />
        </div>
      </div>
    );
  }

  // Dedup friends by id
  const friendsCount = friends
    ? new Set(friends.map((f: any) => f.id)).size
    : 0;

  const firstName = (userName || "traveller").split(" ")[0];

  // First visit (no trips of their own or joined): one question instead of an empty dashboard.
  if (stats.activeTrips === 0) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-4 pt-20 pb-12">
        <div className="w-full max-w-xl text-center space-y-6">
          <div className="space-y-2">
            <h1 className="font-display font-extrabold text-4xl sm:text-6xl tracking-tighter leading-[0.95]">
              Where to next, {firstName}?
            </h1>
            <p className="text-muted-foreground">
              Name a place and get a day-by-day plan with real costs per person
              in about a minute.
            </p>
          </div>
          <form
            className="flex flex-col sm:flex-row gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              startTrip(destination);
            }}
          >
            <Input
              autoFocus
              aria-label="Where do you want to go?"
              placeholder="Rishikesh, Goa, Spiti…"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              className="h-12 text-base rounded-full px-5 border-foreground"
            />
            <Button
              type="submit"
              size="lg"
              className="h-12"
              disabled={!destination.trim()}
            >
              Plan it
            </Button>
          </form>
          <div className="flex flex-wrap justify-center gap-2">
            {["Rishikesh", "Goa", "Manali", "Jaipur", "Varanasi", "Kasol"].map(
              (place) => (
                <Button
                  key={place}
                  type="button"
                  variant="outline"
                  size="sm"
                  className="rounded-full"
                  onClick={() => startTrip(place)}
                >
                  {place}
                </Button>
              ),
            )}
          </div>
          <p className="text-sm text-muted-foreground">
            Friends already planning? Open the invite link they sent you to join
            their trip.
          </p>
        </div>
      </div>
    );
  }

  const shown = upcomingTrips.length ? upcomingTrips : allTrips;

  return (
    <div className="min-h-screen bg-background pb-16">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-12">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-5">
          <div>
            <p className="nums text-xs uppercase tracking-wider text-muted-foreground">
              {stats.activeTrips} {stats.activeTrips === 1 ? "trip" : "trips"} ·{" "}
              {friendsCount} {friendsCount === 1 ? "friend" : "friends"}
              {stats.currency &&
                ` · ${money(stats.totalSaved, stats.currency)} budget left`}
            </p>
            <h1 className="mt-2 font-display font-extrabold text-4xl sm:text-6xl tracking-tighter leading-[0.95]">
              Hey {firstName}.
            </h1>
          </div>
          <Button asChild size="lg" className="self-start sm:self-auto">
            <Link to="/trip/new">
              <Plus /> Plan a trip
            </Link>
          </Button>
        </div>

        <div className="mt-10 flex items-baseline justify-between">
          <h2 className="font-display font-extrabold text-2xl tracking-tight">
            {upcomingTrips.length ? "Coming up" : "Your trips"}
          </h2>
          <Link
            to="/my-trips"
            className="text-sm font-semibold underline underline-offset-4"
          >
            All trips
          </Link>
        </div>

        {!upcomingTrips.length && (
          <p className="mt-1 text-sm text-muted-foreground">
            Nothing coming up.{" "}
            <Link
              to="/trip/new"
              className="font-semibold text-foreground underline underline-offset-4"
            >
              Plan the next one
            </Link>
          </p>
        )}
        <div className="mt-4 grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {shown.slice(0, 6).map((trip) => (
            <TripPoster key={trip.id} trip={trip} />
          ))}
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
