import { Sparkles, Wallet, Users, Calendar, BedDouble, Share2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

// Only list features that actually ship. Marketing copy that over-promises
// (offline maps, chat, drag & drop) costs trust on first use.
const FeatureSection = () => {
  const features = [
    {
      icon: Sparkles,
      title: "AI Trip Plans",
      description:
        "Tell us your dates, crew size and budget. Get a full plan with realistic Indian bus, train and stay prices in seconds.",
      gradient: "from-primary to-primary-light",
    },
    {
      icon: Wallet,
      title: "Budget, Split & Settle",
      description:
        "See the cost per person before you go, log expenses on the trip, and settle up without the awkward maths.",
      gradient: "from-coral to-coral-light",
    },
    {
      icon: Users,
      title: "Plan Together, Live",
      description:
        "Invite your crew as editors or viewers. Every change shows up for everyone in real time.",
      gradient: "from-mustard to-mustard-light",
    },
    {
      icon: Calendar,
      title: "Day-by-Day Itinerary",
      description:
        "A timeline for every day with times, costs and a map of where you're headed.",
      gradient: "from-primary to-coral",
    },
    {
      icon: BedDouble,
      title: "Stays & Transport Options",
      description:
        "Hostels to homestays, sleeper buses to shared jeeps: compare budget, mid-range and unique picks per city.",
      gradient: "from-coral to-mustard",
    },
    {
      icon: Share2,
      title: "Share & Export",
      description:
        "Send a read-only trip link to anyone, or export a printable PDF itinerary.",
      gradient: "from-mustard to-primary",
    },
  ];

  return (
    <section className="py-16 sm:py-20 lg:py-24 bg-background">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center mb-12 sm:mb-16">
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-black text-gradient-hero mb-3 sm:mb-4">
            Everything you need for epic adventures
          </h2>
          <p className="text-base sm:text-lg md:text-xl text-muted-foreground max-w-3xl mx-auto">
            From route planning to budget tracking, NomadX has all the tools to make your
            backpacking dreams a reality.
          </p>
        </div>

        {/* Features Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
          {features.map((feature, index) => {
            const Icon = feature.icon;
            return (
              <Card
                key={index}
                className="group border-0 bg-card hover:shadow-xl transition-all duration-300 card-hover h-full"
              >
                <CardContent className="p-6 sm:p-7 md:p-8 h-full">
                  <div className="space-y-4">
                    {/* Icon */}
                    <div
                      className={`w-12 h-12 sm:w-14 sm:h-14 bg-gradient-to-r ${feature.gradient} rounded-2xl flex items-center justify-center group-hover:scale-110 transition-transform duration-300`}
                    >
                      <Icon className="w-6 h-6 sm:w-7 sm:h-7 text-white" />
                    </div>

                    {/* Content */}
                    <div className="space-y-2">
                      <h3 className="text-lg sm:text-xl font-bold text-foreground">
                        {feature.title}
                      </h3>
                      <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                        {feature.description}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* Bottom CTA */}
        <div className="text-center mt-12 sm:mt-16">
          <div className="inline-flex items-center space-x-2 bg-primary/5 rounded-full px-4 sm:px-6 py-2.5 sm:py-3 mb-4 sm:mb-6">
            <div className="w-2 h-2 bg-primary rounded-full animate-pulse" />
            <span className="text-xs sm:text-sm text-primary font-medium">
              Join thousands of happy travelers
            </span>
          </div>
          <div className="space-y-2 sm:space-y-4">
            <h3 className="text-xl sm:text-2xl font-bold text-foreground">
              Ready to start your adventure?
            </h3>
            <p className="text-sm sm:text-base text-muted-foreground">
              Create your first trip in under 5 minutes. No credit card required.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};

export default FeatureSection;