import { useState } from "react";
import { Share, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { promptInstall, useInstallMethod } from "@/lib/pwa";
import { cn } from "@/lib/utils";

const HIDDEN_KEY = "nomadx:installHidden";

/** "Get the app" on phones. Shows nothing once installed or where it can't be. */
const InstallApp = ({ dismissible = false, className }: { dismissible?: boolean; className?: string }) => {
  const method = useInstallMethod();
  const [hidden, setHidden] = useState(() => dismissible && localStorage.getItem(HIDDEN_KEY) === "1");
  if (!method || hidden) return null;

  return (
    <section aria-label="Get the app" className={cn("flex items-center gap-3 rounded-xl border border-border bg-card p-3 text-left md:hidden", className)}>
      <img src="/icon-192.png" alt="" width={48} height={48} className="h-12 w-12 shrink-0 rounded-xl border border-border" />
      <div className="min-w-0 flex-1">
        <p className="font-bold leading-tight">Get the app</p>
        <p className="mt-0.5 text-sm text-muted-foreground">
          {method === "ios" ? (
            <>
              Tap <Share aria-hidden="true" className="inline h-4 w-4 align-[-2px]" /> Share in your browser, then Add to Home Screen.
            </>
          ) : (
            "Opens from your home screen."
          )}
        </p>
      </div>
      {method === "button" && (
        <Button size="sm" className="h-11 shrink-0" onClick={promptInstall}>
          Install
        </Button>
      )}
      {dismissible && (
        <Button
          variant="ghost"
          size="icon"
          className="-mr-1 shrink-0"
          aria-label="Hide"
          onClick={() => {
            localStorage.setItem(HIDDEN_KEY, "1");
            setHidden(true);
          }}
        >
          <X />
        </Button>
      )}
    </section>
  );
};

export default InstallApp;
