import { Link } from "react-router-dom";

/*
 * Plain-language policies describing what the app actually does today.
 * Have these reviewed by a lawyer (DPDP Act 2023 for India) before charging
 * money or running ads, and update them whenever data handling changes.
 */

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="space-y-2">
    <h2 className="text-lg font-semibold">{title}</h2>
    <div className="text-sm text-muted-foreground space-y-2 leading-relaxed">{children}</div>
  </section>
);

const Page = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="min-h-screen bg-background">
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div>
        <h1 className="text-3xl font-black text-gradient-hero">{title}</h1>
        <p className="text-xs text-muted-foreground mt-1">Last updated: December 2026</p>
      </div>
      {children}
      <p className="text-sm text-muted-foreground">
        Questions? Write to{" "}
        <a className="text-primary hover:underline" href="mailto:hello@nomadx.app">hello@nomadx.app</a>.
        See also our <Link className="text-primary hover:underline" to={title.startsWith("Privacy") ? "/terms" : "/privacy"}>
          {title.startsWith("Privacy") ? "Terms of Service" : "Privacy Policy"}
        </Link>.
      </p>
    </div>
  </div>
);

export const Privacy = () => (
  <Page title="Privacy Policy">
    <Section title="What we collect">
      <p>Your account details (email, name, username, optional photo, home city, currency and interests), the trips you create or join, and what you add to them: plans, places, stays, transport picks, expenses and splits.</p>
    </Section>
    <Section title="Who can see it">
      <p>Your trips are visible only to you and the people you invite. Other users can see your name, username and photo so they can find you; your email address is never shown to other users. If you turn on a share link, anyone with that link can see a read-only plan, but never costs, budgets or who paid.</p>
    </Section>
    <Section title="Services we use">
      <p>Data is stored with Supabase (database and login). When you ask for an AI plan, your trip title, dates, budget, group size and description are sent to Google Gemini to generate it. Google sign-in is handled by Google.</p>
    </Section>
    <Section title="Your choices">
      <p>You can edit your profile any time in Settings, delete trips you own, and leave trips you were invited to. To delete your account and all of its data, email us and we will do it within 30 days.</p>
    </Section>
  </Page>
);

export const Terms = () => (
  <Page title="Terms of Service">
    <Section title="Using NomadX">
      <p>NomadX helps you plan trips and track shared costs. You are responsible for what you add to your trips and for keeping your login safe.</p>
    </Section>
    <Section title="AI suggestions are suggestions">
      <p>AI-generated plans, prices, timings and places can be wrong or out of date. Check fares, opening hours, permits and safety conditions with the operator before you book or travel. NomadX doesn't sell bookings and isn't responsible for third-party services.</p>
    </Section>
    <Section title="Shared expenses">
      <p>Balances are calculated from what members enter. NomadX doesn't move money and isn't a party to payments between members.</p>
    </Section>
    <Section title="Fair use">
      <p>Don't misuse the service, scrape it, or use it to harass others. Free accounts have a monthly limit on AI plans. We may suspend accounts that break these terms.</p>
    </Section>
  </Page>
);
