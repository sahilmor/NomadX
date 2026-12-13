import { useParams, Link, useNavigate } from "react-router-dom";
import { findTemplate } from "@/data/tripTemplates";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Calendar, IndianRupee, MapPin, ArrowLeft, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

const InspirationDetail = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const plan = findTemplate(id);

  const planThisTrip = () => {
    // In the URL (not router state) so it survives the login redirect.
    if (plan) navigate(`/trip/new?template=${plan.id}`);
  };

  if (!plan) {
    return (
      <div className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center px-4">
        <h2 className="text-2xl sm:text-3xl font-bold mb-4 text-center">
          Plan Not Found
        </h2>
        <p className="text-muted-foreground mb-6 text-center max-w-md">
          We couldn't find that travel plan.
        </p>
        <Button asChild>
          <Link to="/inspirations">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Templates
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 sm:pt-24 pb-10">
      {/* Header */}
      <div className="mb-6 sm:mb-8">
        <Link
          to="/inspirations"
          className="inline-flex items-center text-muted-foreground hover:text-foreground transition-colors mb-3 sm:mb-4 text-sm sm:text-base"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Templates
        </Link>

        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 sm:gap-4">
          <div>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-gradient-hero">
              {plan.title}
            </h1>
            <p className="text-sm sm:text-base lg:text-lg text-muted-foreground mt-2 max-w-2xl">
              {plan.description}
            </p>
          </div>
          <Button className="btn-hero self-start md:self-auto" onClick={planThisTrip}>
            <Sparkles className="w-4 h-4 mr-2" />
            Plan this trip with AI
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6 mb-8">
        <Card className="border-0 bg-card">
          <CardContent className="p-4 sm:p-6 flex items-center space-x-4">
            <div className="w-10 h-10 sm:w-12 sm:h-12 bg-gradient-to-r from-primary to-primary-light rounded-xl flex items-center justify-center">
              <Calendar className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
            </div>
            <div>
              <p className="text-xs sm:text-sm text-muted-foreground mb-1">
                Duration
              </p>
              <span className="text-xl sm:text-2xl font-bold text-foreground">
                {plan.duration} Days
              </span>
            </div>
          </CardContent>
        </Card>

        <Card className="border-0 bg-card">
          <CardContent className="p-4 sm:p-6 flex items-center space-x-4">
            <div className="w-10 h-10 sm:w-12 sm:h-12 bg-gradient-to-r from-coral to-coral-light rounded-xl flex items-center justify-center">
              <IndianRupee className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
            </div>
            <div>
              <p className="text-xs sm:text-sm text-muted-foreground mb-1">
                Approx. per person, from {plan.startFrom}
              </p>
              <span className="text-xl sm:text-2xl font-bold text-foreground">
                ₹{plan.budgetPerPerson.toLocaleString("en-IN")}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card className="border-0 bg-card">
          <CardContent className="p-4 sm:p-6 flex items-center space-x-4">
            <div className="w-10 h-10 sm:w-12 sm:h-12 py-1 px-2 bg-gradient-to-r from-mustard to-mustard-light rounded-xl flex items-center justify-center">
              <MapPin className="w-6 h-6 sm:w-8 sm:h-8 text-white" />
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm text-muted-foreground mb-1">
                Locations
              </p>
              <span className="text-sm sm:text-base font-bold text-foreground line-clamp-2">
                {plan.locations}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tags */}
      <div className="mb-8">
        <h3 className="text-base sm:text-lg font-semibold mb-3">
          Travel Style
        </h3>
        <div className="flex flex-wrap gap-2">
          {plan.tags.map((tag) => (
            <Badge
              key={tag}
              variant={
                tag === "Off-beat"
                  ? "destructive"
                  : tag === "Famous"
                  ? "secondary"
                  : "outline"
              }
              className={`text-xs sm:text-sm px-3 py-1 ${
                tag === "Off-beat"
                  ? "bg-coral/10 text-coral"
                  : tag === "Famous"
                  ? "bg-primary/10 text-primary"
                  : "border-border"
              }`}
            >
              {tag}
            </Badge>
          ))}
        </div>
      </div>

      {/* Detailed Itinerary */}
      <Card className="border-0 bg-card">
        <CardHeader>
          <CardTitle className="text-lg sm:text-xl">
            Day-by-Day Itinerary
          </CardTitle>
          <CardDescription className="text-sm sm:text-base">
            The outline. The AI fills in timings, stays, fares and places for your exact dates.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 sm:space-y-6">
          {plan.detailedPlan.map((item) => (
            <div
              key={item.day}
              className="flex gap-3 sm:gap-4 items-start"
            >
              {/* Timeline Bubble */}
              <div className="flex flex-col items-center">
                <div className="w-9 h-9 sm:w-12 sm:h-12 rounded-full bg-muted flex-shrink-0 flex items-center justify-center font-bold text-primary text-sm sm:text-base">
                  {item.day}
                </div>
                {item.day !== plan.detailedPlan.length && (
                  <div className="w-px flex-1 bg-border mt-1" />
                )}
              </div>

              {/* Content */}
              <div className="pb-4 sm:pb-6 w-full">
                <h4 className="font-semibold text-base sm:text-lg text-foreground mb-1">
                  {item.title}
                </h4>
                <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                  {item.description}
                </p>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
};

export default InspirationDetail;