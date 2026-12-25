import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";

// Only list features that actually ship. Marketing copy that over-promises
// costs trust on first use.
const STEPS = [
  { title: "Say where and how much", body: "Destinations, dates, how many of you, the budget. Pick a vibe: chill, adventure, spiritual, party." },
  { title: "Get the costed plan", body: "Day by day, with Indian train, bus and stay prices, and what it comes to per person." },
  { title: "Drop it in the group chat", body: "Friends join with one link, edit live, log what they spend. NomadX works out who owes whom." },
];

const FEATURES = [
  { word: "Cheaper", body: "One tap rewrites a day, or the whole trip, to cost less." },
  { word: "Split", body: "Log expenses as you go and settle up without the awkward maths." },
  { word: "Live", body: "Everyone edits the same plan. Changes show up for the whole group." },
  { word: "Stays and travel", body: "Hostels to homestays, sleepers to shared jeeps, compared per city." },
  { word: "Map", body: "Your route from city to city, and each day's stops, on one map." },
  { word: "PDF", body: "A printable itinerary, or a read-only link for the family." },
];

const FeatureSection = () => (
  <>
    <section className="bg-card px-5 py-16 sm:px-8 sm:py-24 lg:px-14">
      <div className="mx-auto max-w-[1290px]">
        <h2 className="title">How it works</h2>
        {/* Three stops on a route: across on desktop, down on phones. */}
        <ol className="mt-10 grid md:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.title} className="relative pb-10 pl-14 last:pb-0 md:pb-0 md:pl-0 md:pr-10 md:pt-16">
              {i < STEPS.length - 1 && (
                <span aria-hidden="true" className="absolute bottom-0 left-[17px] top-4 w-1.5 bg-route md:bottom-auto md:left-4 md:right-0 md:top-[17px] md:h-1.5 md:w-full" />
              )}
              <span aria-hidden="true" className="absolute left-0 top-0 grid h-10 w-10 place-items-center rounded-full bg-route text-lg font-bold text-route-foreground">
                {i + 1}
              </span>
              <h3 className="pt-1.5 text-2xl font-black leading-tight md:pt-0">{s.title}</h3>
              <p className="mt-2 text-[17px] text-muted-foreground">{s.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>

    <section className="bg-card px-3 pb-16 sm:px-8 sm:pb-24 lg:px-14">
      {/* One highway board listing what's ahead. */}
      <div className="mx-auto max-w-[1290px] rounded-2xl bg-primary p-2 text-primary-foreground">
        <div className="rounded-xl border-[3px] border-primary-foreground px-5 py-8 sm:px-10 sm:py-12">
          <h2 className="title">What's in it</h2>
          <dl className="mt-8 grid gap-x-14 md:grid-cols-2">
            {FEATURES.map((f) => (
              <div key={f.word} className="border-t-2 border-primary-foreground/30 py-5 sm:grid sm:grid-cols-[10.5rem_1fr] sm:gap-4">
                <dt className="text-2xl font-black leading-tight tracking-tight">{f.word}</dt>
                <dd className="mt-1 text-[17px] leading-snug sm:mt-0.5">{f.body}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>

    <section className="terrain px-5 py-20 sm:px-8 sm:py-28 lg:px-14">
      <div className="mx-auto flex max-w-[1290px] flex-col gap-8 md:flex-row md:items-end md:justify-between">
        <h2 className="text-5xl font-black leading-[0.95] tracking-[-0.045em] sm:text-7xl">
          Where's the
          <br />
          group going?
        </h2>
        <Button asChild size="lg" className="self-start md:self-auto">
          <Link to="/trip/new">Start a trip</Link>
        </Button>
      </div>
    </section>
  </>
);

export default FeatureSection;
