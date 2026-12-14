import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { deleteTrip, getUserTrips } from "@/services/trip.service";
import { Button } from "@/components/ui/button";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/components/ui/use-toast";
import LoadingSpinner from "@/components/LoadingSpinner";
import TripPoster from "@/components/TripPoster";
import { Plus, Trash2 } from "lucide-react";

// Define the type for a single trip based on getUserTrips response
type Trip = Awaited<ReturnType<typeof getUserTrips>>["data"];
type TripCardProps = {
  trip: NonNullable<Trip>[0];
  canDelete: boolean;
  onDelete: (trip: NonNullable<Trip>[0]) => void;
};

// Sub-component for a single trip card
const TripCard: React.FC<TripCardProps> = ({ trip, canDelete, onDelete }) => {
  return (
    <div className="group relative block h-full">
      {canDelete && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={`Delete ${trip.title}`}
          className="absolute top-3 right-3 z-10 h-8 w-8 rounded-full bg-background opacity-0 transition-opacity focus:opacity-100 group-hover:opacity-100"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onDelete(trip);
          }}
        >
          <Trash2 className="h-4 w-4 text-destructive" />
        </Button>
      )}
      <TripPoster trip={trip} />
    </div>
  );
};

const MyTrips = () => {
  const { user, isLoading: authLoading } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const deleteTripMutation = useMutation({
    mutationFn: deleteTrip,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["userTrips"] });
      queryClient.invalidateQueries({ queryKey: ["upcomingTrips"] });
      toast({
        title: "Trip deleted",
        description: "The trip and all its data have been removed.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: `Could not delete trip: ${error.message}`,
        variant: "destructive",
      });
    },
  });

  const [tripToDelete, setTripToDelete] = useState<NonNullable<Trip>[0] | null>(null);

  const {
    data: tripsResult,
    isLoading: isLoadingTrips,
  } = useQuery({
    queryKey: ["userTrips", user?.id],
    queryFn: () => getUserTrips(user!.id),
    enabled: !!user,
  });

  const isDeleting = deleteTripMutation.isPending;

  const isLoading = authLoading || isLoadingTrips;
  const trips = tripsResult?.data;

  // Loading state
  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <LoadingSpinner text="Loading your trips..." />
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-12 pb-16">
      <div className="mb-8 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <h1 className="font-display font-extrabold text-4xl sm:text-6xl tracking-tighter leading-[0.95]">Your trips</h1>
        <Button asChild size="lg" className="self-start sm:self-auto">
          <Link to="/trip/new">
            <Plus /> Plan a trip
          </Link>
        </Button>
      </div>

      {/* Trips Grid */}
      {trips && trips.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
          {trips.map((trip) => (
            <TripCard
              key={trip.id}
              trip={trip}
              canDelete={trip.ownerId === user?.id}
              onDelete={setTripToDelete}
            />
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border-[1.5px] border-dashed border-foreground/40 p-10 text-center">
          <p className="font-display font-extrabold text-2xl">No trips yet</p>
          <p className="mt-1 text-muted-foreground">Plan one, or open an invite link a friend sent you.</p>
          <Button asChild variant="secondary" className="mt-5">
            <Link to="/trip/new">Plan a trip</Link>
          </Button>
        </div>
      )}

      {/* Delete trip confirmation */}
      <AlertDialog
        open={!!tripToDelete}
        onOpenChange={(open) => {
          if (!open) setTripToDelete(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete trip?</AlertDialogTitle>
            <AlertDialogDescription>
              {tripToDelete
                ? `"${tripToDelete.title}" and all its data — itinerary, expenses, stays, transport picks and members — will be permanently deleted. This cannot be undone.`
                : "This trip will be permanently deleted."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={isDeleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (!tripToDelete) return;
                deleteTripMutation.mutate(tripToDelete.id, {
                  onSettled: () => setTripToDelete(null),
                });
              }}
            >
              {isDeleting ? "Deleting..." : "Delete trip"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default MyTrips;