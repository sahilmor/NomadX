import { useState, useEffect } from "react";
import {
  ArrowLeft,
  ArrowRight,
  MapPin,
  Calendar,
  Users,
  DollarSign,
  Search,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import {
  createTrip,
  generateTripPlan,
  addTripMembers,
} from "@/services/trip.service";
import { searchUsersByUsername, getUserProfile } from "@/services/user.service";
import { useToast } from "@/components/ui/use-toast";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import type { Tables } from "@/integrations/supabase/types";

type SearchUser = Pick<Tables<"User">, "id" | "username" | "name" | "image">;

const TRAVEL_STYLES = [
  "Shoestring",
  "Comfort",
  "Adventure",
  "Trekking",
  "Spiritual",
  "Food",
  "Nature",
  "Nightlife",
  "Offbeat",
];

const TripCreator = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();

  const [currentStep, setCurrentStep] = useState(1);
  const [creating, setCreating] = useState(false);
  const [generatingPlan, setGeneratingPlan] = useState(false);
  const [useAI, setUseAI] = useState(true);

  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchUser[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  const [tripData, setTripData] = useState({
    title: "",
    // Landing-page search box sends the place the user typed.
    destinations: ((location.state as any)?.title as string) || "",
    origin: "",
    styles: [] as string[],
    startDate: "",
    endDate: "",
    currency: "INR",
    budget: "",
    travelers: 1,
    description: "",
    invitedFriends: [] as { id: string; username: string | null }[],
  });

  // Profile gives the AI context: where they start from and what they like.
  const [interests, setInterests] = useState<string[]>([]);
  useEffect(() => {
    if (!user) return;
    void getUserProfile(user.id).then(({ data }) => {
      if (!data) return;
      setInterests(data.interests || []);
      if (data.homeCity) {
        setTripData((prev) => (prev.origin ? prev : { ...prev, origin: data.homeCity as string }));
      }
    });
  }, [user]);

  const toggleStyle = (style: string) =>
    setTripData((prev) => ({
      ...prev,
      styles: prev.styles.includes(style)
        ? prev.styles.filter((s) => s !== style)
        : [...prev.styles, style],
    }));

  const destinationList = tripData.destinations
    .split(",")
    .map((d) => d.trim())
    .filter(Boolean);
  const tripTitle = tripData.title.trim() || (destinationList.length ? `${destinationList.join(" + ")} trip` : "");

  useEffect(() => {
    if (!user) return;

    const search = async () => {
      if (searchQuery.trim().length < 2) {
        setSearchResults([]);
        setIsSearching(false);
        return;
      }

      setIsSearching(true);
      const { data } = await searchUsersByUsername(searchQuery, user.id);

      const newResults =
        data?.filter(
          (u) => !tripData.invitedFriends.some((f) => f.id === u.id)
        ) || [];

      setSearchResults(newResults);
      setIsSearching(false);
    };

    const delayDebounceFn = setTimeout(() => {
      void search();
    }, 300);

    return () => clearTimeout(delayDebounceFn);
  }, [searchQuery, user, tripData.invitedFriends]);

  const steps = [
    { number: 1, title: "Destination", icon: MapPin },
    { number: 2, title: "Dates", icon: Calendar },
    { number: 3, title: "People", icon: Users },
    { number: 4, title: "Budget", icon: DollarSign },
  ];

  const currencies = [
    { value: "INR", label: "INR - Indian Currency (Rupees)" },
  ];

  // ISO yyyy-mm-dd strings compare correctly as text.
  const datesInvalid =
    !!tripData.startDate && !!tripData.endDate && tripData.endDate < tripData.startDate;

  const handleNext = () => {
    if (currentStep === 1 && !tripTitle) {
      toast({
        title: "Where to?",
        description: "Add at least one destination.",
        variant: "destructive",
      });
      return;
    }
    if (currentStep === 2 && datesInvalid) {
      toast({
        title: "Check your dates",
        description: "Return date can't be before the departure date.",
        variant: "destructive",
      });
      return;
    }
    if (currentStep < 4) setCurrentStep((prev) => prev + 1);
  };

  const handlePrevious = () => {
    if (currentStep > 1) setCurrentStep((prev) => prev - 1);
  };

  const handleInputChange = (field: string, value: any) => {
    setTripData((prev) => ({ ...prev, [field]: value }));
  };

  const handleAddFriend = (friend: SearchUser) => {
    if (!tripData.invitedFriends.some((f) => f.id === friend.id)) {
      setTripData((prev) => ({
        ...prev,
        invitedFriends: [
          ...prev.invitedFriends,
          { id: friend.id, username: friend.username },
        ],
        travelers: prev.travelers + 1,
      }));
    }
    setSearchQuery("");
    setSearchResults([]);
  };

  const handleRemoveFriend = (friendId: string) => {
    setTripData((prev) => ({
      ...prev,
      invitedFriends: prev.invitedFriends.filter((f) => f.id !== friendId),
      travelers: prev.travelers - 1,
    }));
  };

  const handleCreateTrip = async () => {
    if (!user) {
      toast({
        title: "Log in to create a trip",
        variant: "destructive",
      });
      return;
    }

    if (!tripTitle || !tripData.startDate || !tripData.endDate || datesInvalid) {
      toast({
        title: "Fill in the destination and dates",
        variant: "destructive",
      });
      return;
    }

    setCreating(true);
    try {
      const tripId = crypto.randomUUID();
      const tripInsert = {
        id: tripId,
        ownerId: user.id,
        title: tripTitle,
        startDate: tripData.startDate,
        endDate: tripData.endDate,
        currency: tripData.currency,
        budgetCap: tripData.budget ? parseFloat(tripData.budget) : null,
        totalTravelers: Math.max(1, tripData.travelers || 1),
        visibility: "PRIVATE" as const,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const result = await createTrip(tripInsert);

      if (result.error) {
        throw result.error;
      }

      const memberIds = tripData.invitedFriends.map((f) => f.id);
      if (memberIds.length > 0) {
        const { error: inviteError } = await addTripMembers(tripId, memberIds);
        if (inviteError) {
          toast({
            title: "Warning",
            description:
              "Trip created, but failed to invite friends. You can add them from the trip page.",
            variant: "destructive",
          });
        }
      }

      toast({
        title: "Trip created",
        description: useAI ? "Writing the day-by-day plan. About a minute." : undefined,
      });

      if (useAI && result.data) {
        setGeneratingPlan(true);
        try {
          const planResult = await generateTripPlan(tripId, {
            title: tripTitle,
            origin: tripData.origin.trim() || undefined,
            destinations: destinationList,
            styles: tripData.styles,
            interests,
            startDate: tripData.startDate,
            endDate: tripData.endDate,
            budget: tripData.budget
              ? parseFloat(tripData.budget)
              : undefined,
            currency: tripData.currency,
            description: tripData.description,
            travelers: tripData.travelers,
          });

          if (planResult.error) {
            console.error("Error generating plan:", planResult.error);
            const errorMessage = planResult.error.includes("404")
              ? "AI service not deployed. Please deploy the Edge Function first."
              : planResult.error.includes("401") ||
                planResult.error.includes("token")
              ? "Authentication failed. Please try logging in again."
              : planResult.error.includes("Gemini API key")
              ? "Gemini API key not configured. Please set it in Supabase secrets."
              : planResult.error;

            toast({
              title: "Trip created, but the plan didn't finish",
              description: `${errorMessage}. Add stops yourself, or try again from the trip page.`,
              variant: "default",
            });
          } else {
            toast({
              title: "Your plan is ready",
            });
          }
        } catch (planError: any) {
          console.error("Error generating plan:", planError);
          const errorMessage = planError.message || planError.toString();
          toast({
            title: "Trip Created",
            description: `Trip created but AI plan generation failed: ${errorMessage}. Check console for details.`,
            variant: "default",
          });
        } finally {
          setGeneratingPlan(false);
        }
      }

      navigate("/dashboard");
    } catch (error: any) {
      console.error("Error creating trip:", error);
      toast({
        title: "Error",
        description:
          error.message || "Failed to create trip. Please try again.",
        variant: "destructive",
      });
    } finally {
      setCreating(false);
    }
  };

  const renderStep = () => {
    switch (currentStep) {
      case 1:
        return (
          <div className="space-y-6">
            <div className="text-center space-y-2">
              <h2 className="text-xl sm:text-2xl font-bold text-foreground">
                Where are you headed?
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground">
                The more the AI knows, the better (and cheaper) the plan.
              </p>
            </div>
            <div className="space-y-4">
              <div>
                <Label htmlFor="destinations" className="text-sm font-medium">
                  Destinations
                </Label>
                <Input
                  id="destinations"
                  placeholder="e.g., Rishikesh, Kedarnath"
                  value={tripData.destinations}
                  onChange={(e) => handleInputChange("destinations", e.target.value)}
                  className="mt-1"
                />
                <p className="text-xs text-muted-foreground mt-1">
                  One or more places, separated by commas.
                </p>
              </div>
              <div>
                <Label htmlFor="origin" className="text-sm font-medium">
                  Starting from
                </Label>
                <Input
                  id="origin"
                  placeholder="e.g., Delhi"
                  value={tripData.origin}
                  onChange={(e) => handleInputChange("origin", e.target.value)}
                  className="mt-1"
                />
                <p className="text-xs text-muted-foreground mt-1">
                  Used for getting there and back. Set a home city in Settings to fill this in.
                </p>
              </div>
              <div>
                <Label className="text-sm font-medium">Travel style</Label>
                <div className="flex flex-wrap gap-2 mt-2">
                  {TRAVEL_STYLES.map((style) => {
                    const on = tripData.styles.includes(style);
                    return (
                      <Button
                        key={style}
                        type="button"
                        size="sm"
                        variant={on ? "default" : "outline"}
                        aria-pressed={on}
                        onClick={() => toggleStyle(style)}
                        className="rounded-full"
                      >
                        {style}
                      </Button>
                    );
                  })}
                </div>
              </div>
              <div>
                <Label htmlFor="title" className="text-sm font-medium">
                  Trip name (optional)
                </Label>
                <Input
                  id="title"
                  placeholder={tripTitle || "e.g., Monsoon Rishikesh run"}
                  value={tripData.title}
                  onChange={(e) => handleInputChange("title", e.target.value)}
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor="description" className="text-sm font-medium">
                  Anything else? (optional)
                </Label>
                <Textarea
                  id="description"
                  placeholder="e.g., first trek for two of us, want one rafting day, vegetarian"
                  value={tripData.description}
                  onChange={(e) => handleInputChange("description", e.target.value)}
                  className="mt-1 min-h-[80px]"
                  rows={3}
                />
              </div>
            </div>
          </div>
        );

      case 2:
        return (
          <div className="space-y-6">
            <div className="text-center space-y-2">
              <h2 className="text-xl sm:text-2xl font-bold text-foreground">
                When are you going?
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground">
                Set your departure and return dates
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label
                  htmlFor="startDate"
                  className="text-sm font-medium"
                >
                  Leaving
                </Label>
                <Input
                  id="startDate"
                  type="date"
                  value={tripData.startDate}
                  onChange={(e) =>
                    handleInputChange("startDate", e.target.value)
                  }
                  className="mt-1"
                />
              </div>
              <div>
                <Label
                  htmlFor="endDate"
                  className="text-sm font-medium"
                >
                  Coming back
                </Label>
                <Input
                  id="endDate"
                  type="date"
                  min={tripData.startDate || undefined}
                  value={tripData.endDate}
                  onChange={(e) =>
                    handleInputChange("endDate", e.target.value)
                  }
                  className="mt-1"
                />
              </div>
            </div>
          </div>
        );

      case 3:
        return (
          <div className="space-y-6">
            <div className="text-center space-y-2">
              <h2 className="text-xl sm:text-2xl font-bold text-foreground">
                Who&apos;s coming?
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground">
                Costs are split per person, so count everyone, with or without an
                account. You can invite friends later from the Crew tab.
              </p>
            </div>

            {/* OPTION 1: manual headcount, no accounts needed */}
            <div className="rounded-lg bg-muted/30 p-4 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium">People without accounts</p>
                  <p className="text-xs text-muted-foreground">
                    No signup needed — just count them.
                  </p>
                </div>
                <div className="flex items-center space-x-3">
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    aria-label="Remove one traveler"
                    disabled={
                      tripData.travelers <= 1 + tripData.invitedFriends.length
                    }
                    onClick={() =>
                      handleInputChange(
                        "travelers",
                        Math.max(
                          1 + tripData.invitedFriends.length,
                          tripData.travelers - 1
                        )
                      )
                    }
                  >
                    -
                  </Button>
                  <span className="text-2xl sm:text-3xl font-bold text-foreground w-10 text-center">
                    {Math.max(
                      0,
                      tripData.travelers - 1 - tripData.invitedFriends.length
                    )}
                  </span>
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    aria-label="Add one traveler"
                    onClick={() =>
                      handleInputChange("travelers", tripData.travelers + 1)
                    }
                  >
                    +
                  </Button>
                </div>
              </div>
              <p className="text-xs text-muted-foreground text-right sm:text-left">
                Total travelers:{" "}
                <span className="font-semibold text-foreground">
                  {tripData.travelers}
                </span>{" "}
                (you + {tripData.invitedFriends.length} invited friend
                {tripData.invitedFriends.length === 1 ? "" : "s"} +{" "}
                {Math.max(
                  0,
                  tripData.travelers - 1 - tripData.invitedFriends.length
                )}{" "}
                without accounts)
              </p>
            </div>

            {/* OPTION 2: invite friends who exist on the app */}
            <div className="space-y-2">
              <Label
                htmlFor="invite"
                className="text-sm font-medium"
              >
                Friends with accounts (optional) — search by name, username or email
              </Label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                <Input
                  id="invite"
                  placeholder="Start typing a username..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                  autoComplete="off"
                />
              </div>
            </div>

            {(isSearching || searchResults.length > 0) && (
              <Card className="border-border bg-muted/50">
                <CardContent className="p-2 space-y-1">
                  {isSearching && (
                    <div className="flex items-center space-x-2 p-2">
                      <Skeleton className="h-8 w-8 rounded-full" />
                      <Skeleton className="h-4 w-1/2" />
                    </div>
                  )}
                  {!isSearching &&
                    searchResults.length > 0 &&
                    searchResults.map((friend) => (
                      <Button
                        type="button"
                        variant="ghost"
                        className="w-full justify-start h-auto p-2"
                        key={friend.id}
                        onClick={() => handleAddFriend(friend)}
                      >
                        <Avatar className="h-8 w-8 mr-2">
                          <AvatarImage
                            src={friend.image || undefined}
                            alt={friend.username || "User"}
                          />
                          <AvatarFallback>
                            {friend.username?.[0]?.toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div className="text-left">
                          <p className="font-medium text-sm sm:text-base">
                            {friend.username}
                          </p>
                          {friend.name && (
                            <p className="text-xs text-muted-foreground">
                              {friend.name}
                            </p>
                          )}
                        </div>
                      </Button>
                    ))}
                  {!isSearching &&
                    searchResults.length === 0 &&
                    searchQuery.length > 1 && (
                      <p className="p-2 text-sm text-muted-foreground text-center">
                        No users found.
                      </p>
                    )}
                </CardContent>
              </Card>
            )}

            {tripData.invitedFriends.length > 0 && (
              <div className="space-y-3 pt-2 sm:pt-4">
                <Label className="text-sm font-medium">Invited</Label>
                <div className="flex flex-wrap gap-2">
                  {tripData.invitedFriends.map((friend) => (
                    <Badge
                      key={friend.id}
                      variant="secondary"
                      className="flex items-center gap-1 pl-3 pr-1 py-1 text-xs sm:text-sm rounded-md"
                    >
                      <span>{friend.username}</span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-5 w-5 rounded-full"
                        onClick={() => handleRemoveFriend(friend.id)}
                      >
                        <X className="h-3 w-3" />
                        <span className="sr-only">
                          Remove {friend.username}
                        </span>
                      </Button>
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </div>
        );

      case 4:
        return (
          <div className="space-y-6">
            <div className="text-center space-y-2">
              <h2 className="text-xl sm:text-2xl font-bold text-foreground">
                What&apos;s your budget?
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground">
                For the whole group. You can change it later.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label
                  htmlFor="currency"
                  className="text-sm font-medium"
                >
                  Currency
                </Label>
                <Select
                  value={tripData.currency}
                  onValueChange={(value) =>
                    handleInputChange("currency", value)
                  }
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {currencies.map((currency) => (
                      <SelectItem
                        key={currency.value}
                        value={currency.value}
                      >
                        {currency.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label
                  htmlFor="budget"
                  className="text-sm font-medium"
                >
                  Total budget
                </Label>
                <Input
                  id="budget"
                  type="number"
                  placeholder="2000"
                  value={tripData.budget}
                  onChange={(e) =>
                    handleInputChange("budget", e.target.value)
                  }
                  className="mt-1"
                />
              </div>
            </div>

            <div className="mt-4 sm:mt-6 p-3 sm:p-4 rounded-lg border border-primary/20 bg-primary/5">
              <div className="flex items-start space-x-3">
                <Checkbox
                  id="useAI"
                  checked={useAI}
                  onCheckedChange={(checked) =>
                    setUseAI(checked as boolean)
                  }
                  className="mt-1"
                />
                <div className="flex-1">
                  <Label
                    htmlFor="useAI"
                    className="flex items-center space-x-2 cursor-pointer"
                  >
                    <span className="font-semibold text-sm sm:text-base">
                      Write the day-by-day plan for me
                    </span>
                  </Label>
                  <p className="text-xs sm:text-sm text-muted-foreground mt-1">
                    Times, places, stays and travel with Indian prices, written
                    by AI in about a minute. You can edit everything after.
                  </p>
                </div>
              </div>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {/* Header */}
        <div className="mb-6 sm:mb-8">
          <Link
            to="/dashboard"
            className="inline-flex items-center text-sm sm:text-base text-muted-foreground hover:text-foreground transition-colors mb-3 sm:mb-4"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Dashboard
          </Link>
          <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tighter leading-[0.95]">
            New trip
          </h1>
        </div>

        {/* Stepper: a ticket stub with four punches */}
        <div className="mb-6">
          <div className="flex justify-between font-mono text-[11px] uppercase tracking-wider">
            <span>
              Step {currentStep} / {steps.length} · {steps[currentStep - 1].title}
            </span>
            <span className="hidden sm:inline text-muted-foreground">
              {steps.map((st) => st.title).join(" → ")}
            </span>
          </div>
          <div className="mt-2 grid grid-cols-4 gap-1.5">
            {steps.map((st) => (
              <div
                key={st.number}
                className={`h-2 rounded-full border-[1.5px] border-foreground ${
                  st.number <= currentStep ? "bg-foreground" : "bg-transparent"
                }`}
              />
            ))}
          </div>
        </div>

        <Card>
          <CardContent className="px-4 sm:px-6 md:px-8 py-6 sm:py-8">{renderStep()}</CardContent>
        </Card>

        {/* Footer Buttons */}
        <div className="flex flex-col sm:flex-row justify-between gap-3 sm:gap-4 mt-6 sm:mt-8">
          <Button
            variant="outline"
            onClick={handlePrevious}
            disabled={currentStep === 1}
            className="flex items-center justify-center space-x-2 w-full sm:w-auto"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </Button>

          {currentStep < 4 ? (
            <Button
              onClick={handleNext}
              className="w-full sm:w-auto"
            >
              <span>Continue</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
          ) : (
            <Button
              onClick={handleCreateTrip}
              className="w-full sm:w-auto"
              disabled={creating || generatingPlan}
            >
              {creating || generatingPlan ? (
                <>
                  {useAI && generatingPlan ? (
                    <>
                      <div className="w-4 h-4 border-2 border-background border-t-transparent rounded-full animate-spin mr-2" />
                      <span>Writing your plan…</span>
                    </>
                  ) : (
                    <>
                      <div className="w-4 h-4 border-2 border-background border-t-transparent rounded-full animate-spin mr-2" />
                      <span>{creating ? "Creating…" : "Writing…"}</span>
                    </>
                  )}
                </>
              ) : (
                <>
                  <span>{useAI ? "Create and plan it" : "Create trip"}</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};

export default TripCreator;