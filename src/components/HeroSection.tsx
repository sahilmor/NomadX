import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";

// A sample trip, drawn as a route. Positions are percentages of the 900x700 map.
const CITIES = [
  { name: "Jaipur", nights: 3, x: 73, y: 49 },
  { name: "Jodhpur", nights: 2, x: 36, y: 61 },
  { name: "Jaisalmer", nights: 3, x: 10, y: 26 },
  { name: "Udaipur", nights: 3, x: 44.6, y: 88 },
];
const LEGS = [
  { label: "Train ₹160", x: 79, y: 27 },
  { label: "Night train ₹350", x: 53, y: 46.6 },
  { label: "Train ₹180", x: 23, y: 47.5 },
  { label: "Night bus ₹900", x: 15.5, y: 62 },
];
const ROUTE =
  "M790 90C750 170 700 235 632 302C540 312 420 340 324 386C240 340 160 312 90 301C130 450 250 555 401 591";

const HeroSection = () => {
  const [searchQuery, setSearchQuery] = useState("");
  const navigate = useNavigate();

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    navigate("/trip/new", searchQuery.trim() ? { state: { title: searchQuery.trim() } } : undefined);
  };

  return (
    <section className="terrain overflow-hidden">
      <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-x-6 gap-y-10 px-5 pb-14 pt-24 sm:px-8 lg:min-h-[800px] lg:px-14 lg:pt-20">
        <div className="min-w-0 flex-[1_1_400px]">
          <h1 className="text-[clamp(52px,7vw,92px)] font-black leading-[0.94] tracking-[-0.045em]">
            Plan it.
            <br />
            Split it.
            <br />
            <span className="whitespace-nowrap">Actually go.</span>
          </h1>
          <p className="mt-6 max-w-[27em] text-pretty text-lg leading-normal text-muted-foreground sm:text-[19px]">
            Say where and how much. NomadX writes the day-by-day plan with what it costs each of
            you, then keeps track of who paid for what.
          </p>
          <form onSubmit={handleSearch} className="floating mt-6 flex max-w-[480px] gap-2 p-2">
            <input
              type="text"
              aria-label="Where do you want to go?"
              placeholder="Rishikesh, Goa…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-[52px] min-w-0 flex-1 rounded-md bg-transparent px-3.5 text-lg font-semibold placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            <Button type="submit" size="lg" className="shrink-0">
              Draw my route
            </Button>
          </form>
          <p className="mt-5 font-semibold text-muted-foreground">Free. A full plan takes about a minute.</p>
        </div>

        <div className="relative min-w-[min(100%,300px)] flex-[1_1_600px]" role="img" aria-label="Sample trip: Delhi to Jaipur, Jodhpur, Jaisalmer and Udaipur, 12 days for 4 friends, ₹19,435 each">
          <div className="relative aspect-[900/700] w-full">
            <svg viewBox="0 0 900 700" className="absolute inset-0 h-full w-full overflow-visible">
              <g fill="none" strokeLinecap="round" strokeLinejoin="round">
                <path d="M401 591C590 580 790 400 790 90" className="stroke-route" strokeWidth="4" strokeDasharray="2 13" />
                <path d={ROUTE} stroke="#fff" strokeWidth="15" />
                <path d={ROUTE} className="stroke-route" strokeWidth="7" />
              </g>
              <g fill="#fff" className="stroke-foreground" strokeWidth="6">
                {[[790, 90], [632, 302], [324, 386], [90, 301], [401, 591]].map(([x, y]) => (
                  <circle key={x} cx={x} cy={y} r="11" />
                ))}
              </g>
            </svg>
            <span className="absolute left-[87.8%] top-[6.4%] -translate-x-1/2 -translate-y-1/2 text-[17px] font-bold">Delhi</span>
            {CITIES.map((c) => (
              <div
                key={c.name}
                className="sign absolute origin-top -translate-x-1/2 scale-[0.7] px-3.5 py-2 sm:scale-100"
                style={{ left: `${c.x}%`, top: `${c.y}%` }}
              >
                <strong className="block text-[21px] leading-tight">{c.name}</strong>
                <span className="block text-sm font-semibold leading-tight">{c.nights} nights</span>
              </div>
            ))}
            {LEGS.map((l) => (
              <span
                key={l.label}
                className="absolute hidden -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-md bg-card px-3 py-1.5 text-sm font-bold sm:block"
                style={{ left: `${l.x}%`, top: `${l.y}%` }}
              >
                {l.label}
              </span>
            ))}
          </div>
          <div className="floating mt-14 px-5 py-4 sm:absolute sm:bottom-0 sm:right-0 sm:mt-0">
            <span className="block font-semibold text-muted-foreground">Sample trip, 12 days, 4 friends</span>
            <strong className="block text-[34px] font-black leading-tight tracking-[-0.03em]">₹19,435 each</strong>
            <span className="block font-bold text-primary">₹2,260 under budget</span>
          </div>
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
