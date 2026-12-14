import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { Link } from "react-router-dom";
import {
  MapPin,
  Calendar,
  DollarSign,
  Globe,
  Mail,
  Building2,
  ArrowLeft,
  Edit,
  User,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  getOrCreateUserProfile,
  getUserAllTripsCount,
} from "@/services/user.service";
import LoadingSpinner from "@/components/LoadingSpinner";

const Profile = () => {
  const { user, isLoading: authLoading } = useAuth();
  const [profile, setProfile] = useState<any>(null);
  const [tripsCount, setTripsCount] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchProfile = async () => {
      if (!user) return;

      try {
        const [profileResult, tripsResult] = await Promise.all([
          getOrCreateUserProfile(
            user.id,
            user.email || "",
            user.user_metadata?.full_name
          ),
          getUserAllTripsCount(user.id),   // 🔁 use new function here
        ]);

        if (profileResult.data) {
          setProfile(profileResult.data);
        }
        if (tripsResult.count !== null && tripsResult.count !== undefined) {
          setTripsCount(tripsResult.count);
        }
      } catch (error) {
        console.error("Error fetching profile:", error);
      } finally {
        setLoading(false);
      }
    };

    if (!authLoading) {
      fetchProfile();
    }
  }, [user, authLoading]);

  if (authLoading || loading) {
    return <LoadingSpinner fullscreen text="Loading profile..." />;
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-4">
        <Card className="w-full max-w-md">
          <CardContent className="p-6 text-center space-y-4">
            <p className="text-muted-foreground">
              Please log in to view your profile.
            </p>
            <Button asChild className="w-full sm:w-auto">
              <Link to="/login">Go to Login</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const displayName =
    profile?.name || user.user_metadata?.full_name || "Traveler";
  const displayEmail = profile?.email || user.email || "";
  const displayUserName =
    profile?.userName || user?.user_metadata?.username || "";
  const displayImage = profile?.image || user.user_metadata?.avatar_url || null;
  const homeCity = profile?.homeCity || "Not set";
  const homeCurrency = profile?.homeCurrency || "INR";
  const interests = profile?.interests || [];

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-12 pb-16">
        {/* Header */}
        <div className="mb-6 sm:mb-8">
          <Link
            to="/dashboard"
            className="inline-flex items-center text-muted-foreground hover:text-foreground transition-colors mb-3 sm:mb-4 text-sm sm:text-base"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Dashboard
          </Link>
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tighter leading-[0.95] mb-1 sm:mb-2">
                Profile
              </h1>
              <p className="text-sm sm:text-base text-muted-foreground">
                What friends see when they look you up.
              </p>
            </div>
            <Button asChild variant="outline" className="w-full md:w-auto">
              <Link to="/settings" className="flex items-center justify-center">
                <Edit className="w-4 h-4 mr-2" />
                Edit
              </Link>
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
          {/* Profile Card */}
          <div className="lg:col-span-1">
            <Card>
              <CardContent className="p-6 sm:p-8">
                <div className="flex flex-col items-center text-center space-y-5 sm:space-y-6">
                  <Avatar className="w-24 h-24 sm:w-28 sm:h-28 md:w-32 md:h-32 border-[1.5px] border-foreground">
                    <AvatarImage
                      src={displayImage || undefined}
                      alt={displayName}
                    />
                    <AvatarFallback className="text-3xl sm:text-4xl bg-mustard text-foreground font-display font-extrabold">
                      {displayName[0]?.toUpperCase() || "T"}
                    </AvatarFallback>
                  </Avatar>
                  <div className="space-y-1.5 sm:space-y-2">
                    <h2 className="text-xl sm:text-2xl font-bold text-foreground">
                      {displayName}
                    </h2>
                    {displayUserName && (
                      <div className="flex flex-wrap items-center justify-center gap-1 text-muted-foreground">
                        <User className="w-4 h-4" />
                        <span className="text-xs sm:text-sm break-all">
                          {displayUserName}
                        </span>
                      </div>
                    )}
                  </div>
                  {interests.length > 0 && (
                    <div className="w-full space-y-3">
                      <h3 className="text-xs sm:text-sm font-semibold text-foreground">
                        Interests
                      </h3>
                      <div className="flex flex-wrap gap-2 justify-center">
                        {interests.map((interest: string, index: number) => (
                          <Badge
                            key={index}
                            variant="secondary"
                            className="text-xs sm:text-sm"
                          >
                            {interest}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Stats and Info */}
          <div className="lg:col-span-2 space-y-6">
            {/* Additional Info */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2 text-base sm:text-lg">
                  <Globe className="w-4 h-4 sm:w-5 sm:h-5" />
                  <span>About you</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 sm:space-y-4">
                {/* Trips */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-3 py-3 border-b border-border">
                  <div className="flex items-center space-x-2 sm:space-x-3">
                    <MapPin className="w-4 h-4 sm:w-5 sm:h-5 text-muted-foreground" />
                    <span className="text-sm sm:text-base font-medium text-foreground">Trips</span>
                  </div>
                  <span className="nums text-sm text-muted-foreground sm:text-right">{tripsCount}</span>
                </div>

                {/* Email */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-3 py-3 border-b border-border">
                  <div className="flex items-center space-x-2 sm:space-x-3">
                    <Mail className="w-4 h-4 sm:w-5 sm:h-5 text-muted-foreground" />
                    <span className="text-sm sm:text-base font-medium text-foreground">
                      Email
                    </span>
                  </div>
                  <span className="text-sm text-muted-foreground break-all sm:text-right">
                    {displayEmail}
                  </span>
                </div>

                {/* Home City */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-3 py-3 border-b border-border">
                  <div className="flex items-center space-x-2 sm:space-x-3">
                    <Building2 className="w-4 h-4 sm:w-5 sm:h-5 text-muted-foreground" />
                    <span className="text-sm sm:text-base font-medium text-foreground">
                      Home city
                    </span>
                  </div>
                  <span className="text-sm text-muted-foreground sm:text-right break-words">
                    {homeCity}
                  </span>
                </div>

                {/* Currency */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-3 py-3 border-b border-border">
                  <div className="flex items-center space-x-2 sm:space-x-3">
                    <DollarSign className="w-4 h-4 sm:w-5 sm:h-5 text-muted-foreground" />
                    <span className="text-sm sm:text-base font-medium text-foreground">
                      Currency
                    </span>
                  </div>
                  <span className="text-sm text-muted-foreground sm:text-right break-words">
                    {homeCurrency}
                  </span>
                </div>

                {/* Joined */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-3 py-3">
                  <div className="flex items-center space-x-2 sm:space-x-3">
                    <Calendar className="w-4 h-4 sm:w-5 sm:h-5 text-muted-foreground" />
                    <span className="text-sm sm:text-base font-medium text-foreground">
                      Joined
                    </span>
                  </div>
                  <span className="text-sm text-muted-foreground sm:text-right">
                    {user.created_at
                      ? new Date(user.created_at).toLocaleDateString()
                      : "N/A"}
                  </span>
                </div>
              </CardContent>
            </Card>

          </div>
        </div>
      </div>
    </div>
  );
};

export default Profile;