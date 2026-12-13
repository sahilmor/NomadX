import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { Calendar, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import LoadingSpinner from "@/components/LoadingSpinner";
import { useToast } from "@/components/ui/use-toast";
import { getTripInvitePreview, joinTripByCode } from "@/services/trip.service";

const JoinTrip = () => {
  const { code } = useParams() as { code: string };
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [joining, setJoining] = useState(false);

  const { data: invite, isLoading } = useQuery({
    queryKey: ["tripInvitePreview", code],
    queryFn: () => getTripInvitePreview(code),
  });

  const handleJoin = async () => {
    setJoining(true);
    try {
      const tripId = await joinTripByCode(code);
      queryClient.invalidateQueries({ queryKey: ["trips"] });
      queryClient.invalidateQueries({ queryKey: ["upcomingTrips"] });
      navigate(`/my-trips/${tripId}`, { replace: true });
    } catch (e: any) {
      toast({ title: "Couldn't join", description: e.message, variant: "destructive" });
      setJoining(false);
    }
  };

  if (isLoading) return <LoadingSpinner text="Loading invite..." />;

  return (
    <div className="max-w-md mx-auto px-4 py-16">
      <Card className="border-0 bg-card">
        {!invite ? (
          <CardHeader className="text-center">
            <CardTitle>Invite link not valid</CardTitle>
            <CardDescription>
              It may have been reset by the trip owner. Ask them for a new link.
            </CardDescription>
            <Button className="mt-4" variant="outline" onClick={() => navigate("/dashboard")}>
              Go to dashboard
            </Button>
          </CardHeader>
        ) : (
          <>
            <CardHeader className="text-center">
              <CardDescription>
                {invite.owner_name || "A friend"} invited you to plan
              </CardDescription>
              <CardTitle className="text-2xl">{invite.title}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex justify-center gap-6 text-sm text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <Calendar className="w-4 h-4" />
                  {format(new Date(invite.start_date), "MMM d")} –{" "}
                  {format(new Date(invite.end_date), "MMM d, yyyy")}
                </span>
                <span className="flex items-center gap-1.5">
                  <Users className="w-4 h-4" />
                  {invite.member_count} {invite.member_count === 1 ? "member" : "members"}
                </span>
              </div>
              {invite.is_member ? (
                <Button className="btn-hero w-full" onClick={() => navigate(`/my-trips/${invite.trip_id}`)}>
                  You're already in. Open trip
                </Button>
              ) : (
                <Button className="btn-hero w-full" onClick={handleJoin} disabled={joining}>
                  {joining ? "Joining..." : "Join trip"}
                </Button>
              )}
            </CardContent>
          </>
        )}
      </Card>
    </div>
  );
};

export default JoinTrip;
