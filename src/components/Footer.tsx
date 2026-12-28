import { Link } from "react-router-dom";

const link = "py-1 hover:underline underline-offset-4";

const Footer = () => (
  <footer className="border-t border-border bg-card">
    <div className="mx-auto grid max-w-[1400px] gap-8 px-5 pb-[calc(2.5rem+env(safe-area-inset-bottom))] pt-10 sm:grid-cols-[1fr_auto_auto] sm:gap-16 sm:px-8 lg:px-14">
      <div>
        <Link to="/" className="text-[26px] font-black tracking-[-0.03em]">
          nomadx
        </Link>
        <p className="mt-1 max-w-xs text-muted-foreground">
          Group trips across India, planned and costed per person, split as you go.
        </p>
        <p className="mt-6 text-sm text-muted-foreground">© {new Date().getFullYear()} NomadX. Made in India.</p>
      </div>
      <nav className="flex flex-col font-semibold" aria-label="Product">
        <Link to="/trip/new" className={link}>Plan a trip</Link>
        <Link to="/my-trips" className={link}>Your trips</Link>
        <Link to="/friends" className={link}>Friends</Link>
      </nav>
      <nav className="flex flex-col font-semibold" aria-label="About">
        <a href="mailto:nomadx.trips@gmail.com" className={link}>nomadx.trips@gmail.com</a>
        <Link to="/privacy" className={link}>Privacy</Link>
        <Link to="/terms" className={link}>Terms</Link>
      </nav>
    </div>
  </footer>
);

export default Footer;
