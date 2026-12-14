import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

// A sample trip, drawn the way the real trip page looks.
const SAMPLE = [
  { time: "06:10", title: "Shatabdi to Haridwar", cost: "₹745" },
  { time: "11:30", title: "Mansa Devi ropeway", cost: "₹150" },
  { time: "17:00", title: "Ganga aarti, Har Ki Pauri", cost: "free" },
  { time: "20:00", title: "Chotiwala thali", cost: "₹220" },
];

const HeroSection = () => {
  const [searchQuery, setSearchQuery] = useState("");
  const navigate = useNavigate();

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    navigate("/trip/new", searchQuery.trim() ? { state: { title: searchQuery.trim() } } : undefined);
  };

  return (
    <section className="px-4 sm:px-6 lg:px-8 pt-10 pb-16 sm:pt-16 sm:pb-24">
      <div className="max-w-6xl mx-auto grid lg:grid-cols-[1.1fr_0.9fr] gap-12 lg:gap-16 items-center">
        <div>
          <p className="stamp text-coral mb-6">Group trips · India · on a budget</p>
          <h1 className="font-display font-extrabold text-[44px] leading-[0.95] sm:text-7xl lg:text-[84px] tracking-tighter">
            Plan it.
            <br />
            <span className="sticker bg-mustard -rotate-2 my-1 px-4 sm:px-5">Split it.</span>
            <br />
            Actually go.
          </h1>
          <p className="mt-6 text-lg sm:text-xl text-muted-foreground max-w-lg leading-snug">
            Say where and how much. NomadX writes the day-by-day plan with what it costs each of
            you, then keeps track of who paid for what.
          </p>

          <form onSubmit={handleSearch} className="mt-8 flex gap-2 max-w-lg">
            <Input
              type="text"
              aria-label="Where do you want to go?"
              placeholder="Rishikesh, Goa, Spiti…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-14 text-base sm:text-lg rounded-full px-5 border-foreground"
            />
            <Button type="submit" size="lg" className="h-14 px-6 shrink-0">
              Plan it <ArrowRight />
            </Button>
          </form>
          <p className="mt-3 text-sm text-muted-foreground">Free. A full plan takes about a minute.</p>
        </div>

        {/* The product, not a slogan: a sample trip poster */}
        <div className="relative max-w-sm w-full mx-auto lg:mx-0 rotate-1">
          <div className="rounded-3xl border-[1.5px] border-foreground overflow-hidden bg-card">
            <div className="bg-primary-light text-background px-6 pt-5 pb-8">
              <div className="flex justify-between font-mono text-[11px] uppercase tracking-wider opacity-80">
                <span>Sample trip</span>
                <span>4 friends</span>
              </div>
              <div className="font-display font-extrabold text-5xl leading-none tracking-tighter mt-4">
                HARIDWAR
              </div>
              <div className="mt-2 text-sm opacity-90">Fri–Sun · from Delhi</div>
            </div>
            <div className="px-6 -mt-5 flex gap-2">
              <span className="sticker bg-mustard text-foreground text-lg -rotate-3 border-[1.5px] border-foreground">
                ₹2,960 each
              </span>
              <span className="sticker bg-coral-light text-foreground text-sm font-semibold rotate-2 self-center">
                under budget
              </span>
            </div>
            <div className="px-6 pt-5 pb-6">
              <div className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                Day 1 · Fri
              </div>
              <ul className="mt-2 divide-y divide-dashed divide-foreground/25">
                {SAMPLE.map((r) => (
                  <li key={r.time} className="grid grid-cols-[3.25rem_1fr_auto] gap-2 py-2 text-sm items-baseline">
                    <span className="nums text-xs text-muted-foreground">{r.time}</span>
                    <span className="font-medium">{r.title}</span>
                    <span className="nums text-xs">{r.cost}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
