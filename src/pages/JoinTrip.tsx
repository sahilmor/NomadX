import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { Calendar, Users, Sparkles } from "lucide-react";
import AuthLayout from "@/components/AuthLayout";
import LoadingSpinner from "@/components/LoadingSpinner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/contexts/AuthContext";
import { getTripInvite, joinTripByCode } from "@/services/trip.service";

/**
 * /join/:code — landing page for a trip invite link.
 * Logged out: show what you're joining, then sign up / log in and come back.
 * Logged in: one tap to join, then straight into the trip.
 */
const JoinTrip = () => {
  const { code = "" } = useParams<{ code: string }>();
  const { user, isLoading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  const autoJoined = useRef(false);

  const { data: invite, isLoading } = useQuery({
    queryKey: ["tripInvite", code, user?.id ?? "anon"],
    queryFn: async () => {
      const { data, error } = await getTripInvite(code);
      if (error) throw error;
      return data;
    },
    enabled: !authLoading && code.length >= 8,
  });

  const join = async () => {
    setJoining(true);
    setJoinError(null);
    try {
      const tripId = await joinTripByCode(code);
      navigate(`/my-trips/${tripId}`, { replace: true });
    } catch (e) {
      setJoinError(e instanceof Error ? e.message : "Could not join this trip.");
      setJoining(false);
    }
  };

  // Already a member? Skip the button.
  useEffect(() => {
    if (invite?.already_member && !autoJoined.current) {
      autoJoined.current = true;
      navigate(`/my-trips/${invite.trip_id}`, { replace: true });
    }
  }, [invite, navigate]);

  if (authLoading || isLoading) {
    return <LoadingSpinner fullscreen text="Opening invite..." />;
  }

  const next = encodeURIComponent(`/join/${code}`);

  return (
    <AuthLayout>
      <Card className="w-full border-0 bg-white/90 dark:bg-gray-800/90 backdrop-blur-md shadow-xl rounded-2xl">
        {!invite ? (
          <>
            <CardHeader className="text-center p-6 sm:p-8">
              <CardTitle className="text-2xl font-extrabold">Invite not found</CardTitle>
            </CardHeader>
            <CardContent className="p-6 sm:p-8 pt-0 space-y-4 text-center">
              <p className="text-sm text-muted-foreground">
                This link is invalid or the trip owner reset it. Ask them for a new one.
              </p>
              <Button asChild className="btn-hero w-full">
                <Link to={user ? "/dashboard" : "/"}>Go to NomadX</Link>
              </Button>
            </CardContent>
          </>
        ) : (
          <>
            <CardHeader className="text-center p-6 sm:p-8">
              <p className="text-sm text-muted-foreground mb-1">
                {invite.owner_name || "A friend"} invited you to plan
              </p>
              <CardTitle className="text-2xl sm:text-3xl font-extrabold text-gradient-hero break-words">
                {invite.title}
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6 sm:p-8 pt-0 space-y-5">
              <div className="flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-4 h-4" />
                  {format(new Date(invite.start_date), "MMM d")} to{" "}
                  {format(new Date(invite.end_date), "MMM d, yyyy")}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Users className="w-4 h-4" />
                  {invite.member_count} going
                </span>
              </div>

              <ul className="text-sm space-y-1.5 rounded-lg bg-muted/40 p-4">
                <li className="flex gap-2"><Sparkles className="w-4 h-4 text-primary mt-0.5" /> See and edit the day-by-day plan together</li>
                <li className="flex gap-2"><Sparkles className="w-4 h-4 text-primary mt-0.5" /> Vote on stays and transport</li>
                <li className="flex gap-2"><Sparkles className="w-4 h-4 text-primary mt-0.5" /> Split costs and see who owes whom</li>
              </ul>

              {joinError && (
                <p className="text-sm text-destructive text-center">{joinError}</p>
              )}

              {user ? (
                <Button className="btn-hero w-full" onClick={join} disabled={joining}>
                  {joining ? "Joining..." : "Join this trip"}
                </Button>
              ) : (
                <div className="space-y-2">
                  <Button asChild className="btn-hero w-full">
                    <Link to={`/signup?next=${next}`}>Sign up to join (free)</Link>
                  </Button>
                  <Button asChild variant="outline" className="w-full">
                    <Link to={`/login?next=${next}`}>I already have an account</Link>
                  </Button>
                </div>
              )}
            </CardContent>
          </>
        )}
      </Card>
    </AuthLayout>
  );
};

export default JoinTrip;
