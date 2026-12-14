import type { ReactNode } from "react";
import { ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { track } from "@/lib/analytics";
import { affiliate } from "@/lib/bookingLinks";

// A booking-site button: adds the affiliate id when one is set and counts the click.
export const BookingLink = ({
  href,
  site,
  kind,
  children,
}: {
  href: string;
  site: string;
  kind: "stay" | "bus" | "train";
  children: ReactNode;
}) => (
  <Button asChild size="sm" variant="outline" className="flex-1 h-8 text-xs">
    <a
      href={affiliate(href)}
      target="_blank"
      rel="noopener sponsored"
      onClick={() => track("booking_clicked", { site, kind })}
    >
      <ExternalLink className="w-3 h-3 mr-1" /> {children}
    </a>
  </Button>
);
