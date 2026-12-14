import { Link } from "react-router-dom";

const Footer = () => (
  <footer className="mt-auto border-t-[1.5px] border-foreground bg-background">
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 grid gap-8 sm:grid-cols-[1fr_auto_auto] sm:gap-16">
      <div>
        <Link to="/" className="font-display font-extrabold text-3xl tracking-tighter">
          nomadx
        </Link>
        <p className="mt-2 text-sm text-muted-foreground max-w-xs">
          Group trips across India, planned and costed per person, split as you go.
        </p>
      </div>
      <nav className="flex flex-col gap-2 text-sm" aria-label="Product">
        <Link to="/trip/new" className="hover:underline underline-offset-4">Plan a trip</Link>
        <Link to="/my-trips" className="hover:underline underline-offset-4">Your trips</Link>
        <Link to="/friends" className="hover:underline underline-offset-4">Friends</Link>
      </nav>
      <nav className="flex flex-col gap-2 text-sm" aria-label="About">
        <a href="mailto:nomadx.trips@gmail.com" className="hover:underline underline-offset-4">nomadx.trips@gmail.com</a>
        <Link to="/privacy" className="hover:underline underline-offset-4">Privacy</Link>
        <Link to="/terms" className="hover:underline underline-offset-4">Terms</Link>
      </nav>
    </div>
    <div className="tear">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex justify-between font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
        <span>© {new Date().getFullYear()} nomadx</span>
        <span>Made in India</span>
      </div>
    </div>
  </footer>
);

export default Footer;
