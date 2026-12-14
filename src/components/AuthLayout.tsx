import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

const AuthLayout = ({ children }: { children: React.ReactNode }) => {
  return (
    <div className="min-h-screen bg-background relative flex items-center justify-center px-4 py-6 sm:px-6 sm:py-8 lg:px-8 overflow-hidden">
      {/* Back to Home */}
      <div className="absolute top-3 left-3 sm:top-4 sm:left-4 z-10">
        <Link
          to="/"
          className="inline-flex items-center text-xs sm:text-sm text-muted-foreground hover:text-foreground transition-colors px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-md"
        >
          <ArrowLeft className="w-3 h-3 sm:w-4 sm:h-4 mr-1.5 sm:mr-2" />
          <span className="hidden xs:inline">Back to Home</span>
          <span className="xs:hidden">Back</span>
        </Link>
      </div>

      {/* Poster corner: a big outlined word behind the card, ticket stub in the other corner */}
      <div className="absolute inset-0 z-0 pointer-events-none select-none" aria-hidden="true">
        <div className="absolute -bottom-6 -left-2 font-display font-extrabold text-[22vw] leading-none tracking-tighter text-transparent [-webkit-text-stroke:1.5px_hsl(var(--foreground)/0.12)]">
          go.
        </div>
        <div className="hidden sm:block absolute top-16 right-10 stamp text-coral rotate-6">nomadx · est. 2026</div>
      </div>

      {/* Auth Card Container */}
      <div className="relative z-10 w-full max-w-sm sm:max-w-md">
        {children}
      </div>
    </div>
  );
};

export default AuthLayout;