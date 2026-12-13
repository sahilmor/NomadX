import { supabase } from '@/integrations/supabase/client';
import type { Tables, TablesInsert } from '@/integrations/supabase/types';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useEffect } from 'react';

type NotificationInsert = TablesInsert<"notifications">;

// Define the shape of our notification with the joined actor profile
export type NotificationWithActor = Tables<'notifications'> & {
  actor: Pick<Tables<'User'>, 'id' | 'username' | 'name'> | null;
  // We can add trip data here later if needed
  // trip: Pick<Tables<'Trip'>, 'id' | 'title'> | null;
};

/**
 * Fetches the 10 most recent notifications for a user,
 * joining the profile of the user who caused the notification.
 */
export const getNotifications = async (userId: string) => {
  if (!userId) return { data: [], error: null };

  try {
    const { data, error } = await supabase
      .from('notifications')
      .select(`
        *,
        actor:User!actor_id (
          id,
          username,
          name
        )
      `)
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(10);

    if (error) throw error;

    return { data: data as NotificationWithActor[], error: null };
  } catch (error: any) {
    console.error('Error fetching notifications:', error);
    return { data: null, error };
  }
};

/**
 * Hook to fetch notifications and subscribe to real-time updates.
 */
export const useNotifications = (userId: string) => {
  const queryClient = useQueryClient();

  // Set up a real-time subscription
  useEffect(() => {
    if (!userId) return;

    const channel = supabase
      .channel(`notifications:${userId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` },
        () => {
          // When a new notification comes in, refetch the list
          queryClient.invalidateQueries({ queryKey: ['notifications', userId] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, queryClient]);

  // Return the query
  return useQuery({
    queryKey: ['notifications', userId],
    queryFn: async () => {
      const { data, error } = await getNotifications(userId);
      if (error) throw new Error(error.message);
      return data;
    },
    enabled: !!userId,
  });
};

/**
 * Marks a single notification as read.
 */
export const markNotificationAsRead = async (notificationId: string) => {
  try {
    const { data, error } = await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('id', notificationId)
      .select()
      .single();
    
    if (error) throw error;
    return { data, error: null };

  } catch (error: any) {
    console.error('Error marking notification as read:', error);
    return { data: null, error };
  }
};

/**
 * Hook to provide a mutation function for marking a notification as read.
 */
export const useMarkNotificationAsRead = () => {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  return useMutation({
    mutationFn: markNotificationAsRead,
    onSuccess: (updatedNotification) => {
      // Manually update the query cache to set `is_read` to true
      // This gives an instant UI update without a full refetch
      queryClient.setQueryData(['notifications', user?.id], (oldData: NotificationWithActor[] | undefined) => {
        return oldData ? oldData.map(n => 
          n.id === updatedNotification?.data?.id ? { ...n, is_read: true } : n
        ) : [];
      });
    },
    onError: (error) => {
      console.error("Failed to mark notification as read:", error);
    }
  });
};

export const createFriendRequestNotification = async (params: {
  recipientUserId: string; // the person receiving the request
  actorUserId: string;     // the sender
}) => {
  const payload: NotificationInsert = {
    id: crypto.randomUUID(),
    user_id: params.recipientUserId,
    actor_id: params.actorUserId,
    type: "FRIEND_ADDED",
    is_read: false,
    related_entity_id: params.actorUserId, // navigate to sender's profile
  };

  const { data, error } = await supabase
    .from("notifications")
    .insert(payload)
    .select()
    .single();

  if (error) {
    console.error("Error creating friend request notification:", error);
    return { data: null, error };
  }

  return { data, error: null };
};

export const createTripInviteNotification = async (params: {
  recipientUserId: string; // who receives the notification
  actorUserId: string;     // who triggered it (current user)
  tripId: string;          // we save this in related_entity_id
}) => {
  const payload: NotificationInsert = {
    id: crypto.randomUUID(),           // required in your schema style
    user_id: params.recipientUserId,   // notification target
    actor_id: params.actorUserId,      // who did the action
    type: "TRIP_INVITE",               // 👈 must exist in your enum
    is_read: false,
    related_entity_id: params.tripId,  // used later to navigate to /trip/:id
  };

  const { data, error } = await supabase
    .from("notifications")
    .insert(payload)
    .select()
    .single();

  if (error) {
    console.error("Error creating trip invite notification:", error);
    throw error;
  }

  return { data, error: null };
};
/**
 * Fetches ALL notifications for a user (up to 100), newest first.
 * Used by the full /notifications page, unlike the 10-item bell dropdown.
 */
export const getAllNotifications = async (userId: string) => {
  if (!userId) return { data: [], error: null };

  try {
    const { data, error } = await supabase
      .from('notifications')
      .select(`
        *,
        actor:User!actor_id (
          id,
          username,
          name
        )
      `)
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(100);

    if (error) throw error;

    return { data: data as NotificationWithActor[], error: null };
  } catch (error: any) {
    console.error('Error fetching all notifications:', error);
    return { data: null, error };
  }
};

/**
 * Marks every unread notification for the user as read in one update.
 */
export const markAllNotificationsAsRead = async (userId: string) => {
  try {
    const { data, error } = await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', userId)
      .eq('is_read', false)
      .select('id');

    if (error) throw error;
    return { data, error: null };
  } catch (error: any) {
    console.error('Error marking all notifications as read:', error);
    return { data: null, error };
  }
};

export const useMarkAllNotificationsAsRead = () => {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  return useMutation({
    mutationFn: async () => {
      const { data, error } = await markAllNotificationsAsRead(user?.id || "");
      if (error) throw new Error(error.message);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications', user?.id] });
    },
  });
};

export const useAllNotifications = (userId: string) => {
  return useQuery({
    queryKey: ['notifications', 'all', userId],
    queryFn: async () => {
      const { data, error } = await getAllNotifications(userId);
      if (error) throw new Error(error.message);
      return data;
    },
    enabled: !!userId,
  });
};


/**
 * Single source of truth for how a notification reads and where it links.
 * Used by both the header bell and the /notifications page.
 */
export const describeNotification = (
  notification: NotificationWithActor
): { text: string; href: string | null } => {
  const actorName =
    notification.actor?.name || notification.actor?.username || "Someone";
  const tripHref = notification.related_entity_id
    ? `/my-trips/${notification.related_entity_id}`
    : null;

  switch (notification.type) {
    case "FRIEND_ADDED":
      return { text: `${actorName} sent you a friend request.`, href: "/friends" };
    case "TRIP_INVITE":
      return { text: `${actorName} added you to a trip.`, href: tripHref };
    case "TRIP_JOINED":
      return { text: `${actorName} joined your trip via invite link.`, href: tripHref };
    case "PLAN_READY":
      return { text: "Your AI plan is ready to view.", href: tripHref };
    case "WELCOME":
      return { text: "Welcome to NomadX! Create your first trip to get started.", href: "/trip/new" };
    default:
      return { text: "You have a new notification.", href: null };
  }
};
