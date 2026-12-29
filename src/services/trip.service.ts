import { supabase } from '@/integrations/supabase/client';
import type { Tables, TablesInsert, TablesUpdate } from '@/integrations/supabase/types';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'; 
import { track } from '@/lib/analytics';
import { startOfToday } from 'date-fns';

type Trip = Tables<'Trip'>;
type TripInsert = TablesInsert<'Trip'>;
type TripUpdate = TablesUpdate<'Trip'>;
type UserProfile = Tables<'User'>;
type TripMember = Tables<'TripMember'>;
type TripMemberInsert = TablesInsert<'TripMember'>;

export type TripWithOwner = Trip & {
  User: Pick<UserProfile, 'id' | 'name' | 'username' | 'image'> | null;
};

export type TripMemberWithUser = TripMember & {
  User: Pick<UserProfile, 'id' | 'name' | 'image' | 'username'> | null;
};

const calculateDays = (startDate: string, endDate: string): number => {
  const start = new Date(startDate);
  const end = new Date(endDate);
  // Inclusive, matching the trip page: Jan 20 -> Jan 21 is 2 days.
  return Math.max(1, Math.round((end.getTime() - start.getTime()) / 86400000) + 1);
};

const formatDate = (dateString: string): string => {
  return new Date(dateString).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

export const generateTripPlan = async (
  tripId: string,
  tripData:
    | {
        title: string;
        startDate: string;
        endDate: string;
        budget?: number;
        currency?: string;
        description?: string;
        travelers?: number;
        origin?: string;
        destinations?: string[];
        styles?: string[];
        interests?: string[];
      }
    | { mode: "redo"; days: string[]; cheaper: boolean }
) => {
  try {
    
    const session = await supabase.auth.getSession();
    if (!session) throw new Error("No session");
    const accessToken = session.data.session?.access_token;
    
    if (!accessToken) {
      throw new Error('No active session');
    }

    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
    const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || `${supabaseUrl}/functions/v1`;
    
    const response = await fetch(`${apiBaseUrl}/generate-trip-plan`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken}`,
        'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY,
      },
      body: JSON.stringify({
        tripId,
        ...tripData,
      }),
    });

    const kind = "mode" in tripData ? (tripData.cheaper ? "cheaper" : "new_ideas") : "full_plan";
    if (!response.ok) {
      track('ai_failed', { kind, status: response.status });
      let errorMessage = 'Failed to generate travel plan';
      try {
        const errorData = await response.json();
        errorMessage = errorData.error || errorData.message || errorData.details || errorMessage;
        console.error('API Error Response:', {
          status: response.status,
          statusText: response.statusText,
          error: errorData
        });
      } catch (parseError) {
        const errorText = await response.text();
        errorMessage = `HTTP ${response.status}: ${response.statusText}`;
        console.error('API Error (non-JSON):', {
          status: response.status,
          statusText: response.statusText,
          body: errorText.substring(0, 500)
        });
      }
      throw new Error(errorMessage);
    }

    const result = await response.json();
    track('ai_used', { kind, trip_id: tripId });
    return { data: result, error: null };
  } catch (error: any) {
    console.error('Error generating trip plan:', {
      message: error.message,
      stack: error.stack,
      name: error.name
    });
    return { 
      data: null, 
      error: error.message || 'Failed to generate travel plan. Please check console for details.' 
    };
  }
};

export const createTrip = async (tripData: TripInsert) => {
  try {
    const { data, error } = await supabase
      .from('Trip')
      .insert(tripData)
      .select()
      .single();

    if (error) {
      console.error('Error creating trip:', error);
      return { data: null, error };
    }

    track('trip_created', { trip_id: data.id });
    return { data: data as Trip, error: null };
  } catch (error: any) {
    console.error('Error in createTrip:', error);
    return { data: null, error };
  }
};

/**
 * Get all trips where the user is either:
 *  - the owner (Trip.ownerId = userId), OR
 *  - a member (TripMember.userId = userId)
 * and compute membersCount, days, formattedStartDate.
 */
export const getUserTrips = async (userId: string) => {
  try {
    if (!userId) {
      return { data: [] as (Trip & { membersCount: number; days: number; formattedStartDate: string })[], error: null };
    }

    // 1) Trips the user owns
    const { data: ownedTrips, error: ownedError } = await supabase
      .from('Trip')
      .select('*')
      .eq('ownerId', userId);

    if (ownedError) {
      console.error('Error fetching owned trips:', ownedError);
      return { data: null, error: ownedError };
    }

    // 2) Trips where the user is a member (TripMember)
    const { data: memberRows, error: memberError } = await supabase
      .from('TripMember')
      .select(`
        tripId,
        Trip (*)
      `)
      .eq('userId', userId);

    if (memberError) {
      console.error('Error fetching member trips:', memberError);
      return { data: null, error: memberError };
    }

    // 3) Combine owned trips and member trips, de-duplicate by trip id
    const allTripsMap = new Map<string, Trip>();

    (ownedTrips || []).forEach((trip) => {
      if (!trip) return;
      allTripsMap.set(trip.id, trip as Trip);
    });

    (memberRows || []).forEach((row: any) => {
      const trip = row.Trip as Trip | null;
      if (trip && trip.id) {
        allTripsMap.set(trip.id, trip);
      }
    });

    const allTrips = Array.from(allTripsMap.values());

    // 4) For each trip, compute membersCount, days, formattedStartDate
    const tripsWithMembers = await Promise.all(
      allTrips.map(async (trip) => {
        const { count } = await supabase
          .from('TripMember')
          .select('*', { count: 'exact', head: true })
          .eq('tripId', trip.id);

        return {
          ...trip,
          // +1 to include owner (TripMember usually only stores guests)
          membersCount: (count || 0) + 1,
          days: calculateDays(trip.startDate, trip.endDate),
          formattedStartDate: formatDate(trip.startDate),
        };
      })
    );

    // Sort by createdAt (newest first) – keeps your original behavior
    tripsWithMembers.sort((a, b) => {
      const aCreated = a.createdAt || '';
      const bCreated = b.createdAt || '';
      return bCreated.localeCompare(aCreated);
    });

    return {
      data: tripsWithMembers as (Trip & {
        membersCount: number;
        days: number;
        formattedStartDate: string;
      })[],
      error: null,
    };
  } catch (error: any) {
    console.error('Error in getUserTrips:', error);
    return { data: null, error };
  }
};

export const getUpcomingTrips = async (userId: string) => {
  try {
    const { data: trips, error } = await getUserTrips(userId);
    
    if (error || !trips) {
      return { data: [], error };
    }

    // Trips that are on now count too, up to and including their last day.
    const upcoming = trips
      .filter(trip => new Date(trip.endDate) >= startOfToday())
      .sort((a, b) => (a.startDate < b.startDate ? -1 : 1));
    return { data: upcoming, error: null };
  } catch (error: any) {
    console.error('Error in getUpcomingTrips:', error);
    return { data: [], error };
  }
};

export const getTripById = async (tripId: string) => {
  try {
    const { data, error } = await supabase
      .from('Trip')
      .select(`
        *,
        User (
          id,
          name,
          username,
          image
        )
      `)
      .eq('id', tripId)
      .maybeSingle(); 

    if (error) {
      console.error('Error fetching trip:', error);
      return { data: null, error };
    }

    return { data: data as TripWithOwner | null, error: null };
  } catch (error: any) {
    console.error('Error in getTripById:', error);
    return { data: null, error };
  }
};

export const useTrip = (tripId: string) => {
  return useQuery({
    queryKey: ['trip', tripId],
    queryFn: async () => {
      const { data, error } = await getTripById(tripId);
      if (error) throw new Error(error.message);
      return data;
    },
    enabled: !!tripId, 
  });
};

export const updateTrip = async (tripId: string, updates: TripUpdate) => {
  try {
    const { data, error } = await supabase
      .from('Trip')
      .update(updates)
      .eq('id', tripId)
      .select()
      .single();

    if (error) {
      console.error('Error updating trip:', error);
      return { data: null, error };
    }

    return { data: data as Trip, error: null };
  } catch (error: any) {
    console.error('Error in updateTrip:', error);
    return { data: null, error };
  }
};

export const deleteTrip = async (tripId: string) => {
  try {
    const { error } = await supabase
      .from('Trip')
      .delete()
      .eq('id', tripId);

    if (error) {
      console.error('Error deleting trip:', error);
      return { error };
    }

    return { error: null };
  } catch (error: any) {
    console.error('Error in deleteTrip:', error);
    return { error };
  }
};

export const getTripMembers = async (tripId: string) => {
  try {
    const { data, error } = await supabase
      .from('TripMember')
      .select(`
        *,
        User (
          id,
          name,
          image,
          username
        )
      `)
      .eq('tripId', tripId);

    if (error) {
      console.error('Error fetching trip members:', error);
      return { data: null, error };
    }

    return { data: data as any as TripMemberWithUser[], error: null };
  } catch (error: any) {
    console.error('Error in getTripMembers:', error);
    return { data: null, error };
  }
};

export const useTripMembers = (tripId: string) => {
  return useQuery({
    queryKey: ['tripMembers', tripId],
    queryFn: async () => {
      const { data, error } = await getTripMembers(tripId);
      if (error) throw new Error(error.message);
      return data;
    },
    enabled: !!tripId,
  });
};

export const addTripMembers = async (tripId: string, memberIds: string[]) => {
  if (!memberIds || memberIds.length === 0) {
    return { data: [], error: null };
  }

  const membersToInsert: TripMemberInsert[] = memberIds.map((userId) => ({
    id: crypto.randomUUID(),
    tripId: tripId,
    userId: userId,
    role: 'VIEWER',
    status: 'ACCEPTED'
  }));

  try {
    const { data, error } = await supabase
      .from('TripMember')
      .insert(membersToInsert)
      .select();

    if (error) {
      console.error('Error adding trip members:', error);
      return { data: null, error };
    }

    return { data, error: null };
  } catch (error: any) {
    console.error('Error in addTripMembers:', error);
    return { data: null, error };
  }
};

export const removeTripMember = async ({ tripId, userId }: { tripId: string, userId: string }) => {
  try {
    const { error } = await supabase
      .from('TripMember')
      .delete()
      .eq('tripId', tripId)
      .eq('userId', userId);

    if (error) throw error;
    return { error: null };
  } catch (error: any) {
    console.error('Error removing trip member:', error);
    return { error };
  }
};

export const useRemoveTripMember = (tripId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: removeTripMember,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tripMembers', tripId] });
    },
  });
};

export const inviteTripMember = async (payload: TripMemberInsert) => {
  const { data, error } = await supabase
    .from("TripMember")
    .insert(payload)
    .select("*, User(id, name, image, username)")
    .single();

  if (error) {
    console.error("Error inviting trip member:", error);
    throw error;
  }

  return data as TripMember;
};

export const useInviteTripMember = (tripId: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: inviteTripMember,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tripMembers", tripId] });
    },
  });
};

export const useSetTotalTravelers = (tripId: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (totalTravelers: number) => {
      const { error } = await supabase
        .from('Trip')
        .update({ totalTravelers })
        .eq('id', tripId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['trip', tripId] });
      queryClient.invalidateQueries({ queryKey: ['trips'] });
    },
  });
};

// ---- Invite links (migration 017) ----

/** Owner only. Created on first call; `reset` invalidates the old link. */
export const useTripInviteCode = (tripId: string, enabled: boolean) => {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ['tripInvite', tripId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('trip_invite_code', { t: tripId });
      if (error) throw error;
      return data;
    },
    enabled: !!tripId && enabled,
    staleTime: Infinity,
  });
  const reset = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc('trip_invite_code', { t: tripId, reset: true });
      if (error) throw error;
      return data;
    },
    onSuccess: (code) => queryClient.setQueryData(['tripInvite', tripId], code),
  });
  return { code: query.data, isLoading: query.isLoading, reset };
};

export const getTripInvitePreview = async (code: string) => {
  const { data, error } = await supabase.rpc('trip_invite_preview', { c: code });
  if (error) throw error;
  return data?.[0] ?? null;
};

export const joinTripByCode = async (code: string) => {
  const { data, error } = await supabase.rpc('join_trip', { c: code });
  if (error) throw error;
  track('trip_joined', { trip_id: data });
  return data;
};

/**
 * Optional: React Query hook for "My Trips" page
 */
export const useUserTrips = (userId: string) => {
  return useQuery({
    queryKey: ['userTrips', userId],
    queryFn: async () => {
      const { data, error } = await getUserTrips(userId);
      if (error) throw new Error(error.message);
      return data;
    },
    enabled: !!userId,
  });
};