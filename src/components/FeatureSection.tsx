import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";

// Only list features that actually ship. Marketing copy that over-promises
// costs trust on first use.
const STEPS = [
  { n: "01", title: "Say where and how much", body: "Destinations, dates, how many of you, the budget. Pick a vibe: chill, adventure, spiritual, party." },
  { n: "02", title: "Get the costed plan", body: "Day by day, with real Indian train, bus and stay prices, and what it comes to per person." },
  { n: "03", title: "Drop it in the group chat", body: "Friends join with one link, edit live, log what they spend. NomadX works out who owes whom." },
];

const BOARD = [
  { word: "Cheaper", body: "One tap rewrites a day, or the whole trip, to cost less.", cls: "bg-mustard text-foreground -rotate-1" },
  { word: "Split", body: "Log expenses as you go and settle up without the awkward maths.", cls: "bg-primary-light text-background rotate-1" },
  { word: "Live", body: "Everyone edits the same plan. Changes show up for the whole group.", cls: "bg-card text-foreground" },
  { word: "Stays + travel", body: "Hostels to homestays, sleepers to shared jeeps, compared per city.", cls: "bg-coral text-background rotate-1" },
  { word: "Map", body: "Every stop of every day on a map, so the route makes sense.", cls: "bg-card text-foreground -rotate-1" },
  { word: "PDF", body: "A printable itinerary, or a read-only link for the family.", cls: "bg-foreground text-background" },
];

const FeatureSection = () => (
  <>
    <section className="px-4 sm:px-6 lg:px-8 py-16 sm:py-20 border-t-[1.5px] border-foreground">
      <div className="max-w-6xl mx-auto">
        <h2 className="font-display font-extrabold text-4xl sm:text-5xl tracking-tighter">How it works</h2>
        <ol className="mt-10 grid md:grid-cols-3 gap-0">
          {STEPS.map((s, i) => (
            <li
              key={s.n}
              className={`py-6 md:py-0 md:px-8 ${i > 0 ? "tear md:border-t-0 md:border-l-[1.5px] md:border-dashed md:border-foreground/30" : ""} ${i === 0 ? "md:pl-0" : ""}`}
            >
              <div className="nums text-sm text-coral">{s.n}</div>
              <h3 className="mt-2 text-2xl font-extrabold leading-tight">{s.title}</h3>
              <p className="mt-2 text-muted-foreground">{s.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>

    <section className="px-4 sm:px-6 lg:px-8 py-16 sm:py-20 bg-secondary border-y-[1.5px] border-foreground">
      <div className="max-w-6xl mx-auto">
        <h2 className="font-display font-extrabold text-4xl sm:text-5xl tracking-tighter">What's in it</h2>
        <div className="mt-10 grid sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {BOARD.map((b) => (
            <div key={b.word} className={`rounded-2xl border-[1.5px] border-foreground p-6 ${b.cls}`}>
              <div className="font-display font-extrabold text-4xl tracking-tighter leading-none">{b.word}</div>
              <p className="mt-3 text-[15px] leading-snug opacity-90">{b.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>

    <section className="px-4 sm:px-6 lg:px-8 py-20 sm:py-24 bg-foreground text-background">
      <div className="max-w-6xl mx-auto flex flex-col md:flex-row md:items-end md:justify-between gap-8">
        <h2 className="font-display font-extrabold text-5xl sm:text-6xl tracking-tighter leading-[0.95]">
          Where's the
          <br />
          group going?
        </h2>
        <Link
          to="/trip/new"
          className="inline-flex items-center justify-center gap-2 rounded-full bg-mustard text-foreground font-semibold h-14 px-8 text-lg hover:bg-mustard-light transition-colors self-start md:self-auto"
        >
          Start a trip <ArrowRight className="w-5 h-5" />
        </Link>
      </div>
    </section>
  </>
);

export default FeatureSection;
