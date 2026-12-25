import { useLocation, Link } from "react-router-dom";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  return (
    <div className="terrain flex min-h-screen flex-col items-center justify-center gap-6 px-5 text-center">
      <h1 className="sign px-8 pb-5 pt-6 text-5xl font-black tracking-tight">Road ends here</h1>
      <p className="text-lg font-semibold">There's no page at this address.</p>
      <Button asChild size="lg">
        <Link to="/">Back to the start</Link>
      </Button>
    </div>
  );
};

export default NotFound;
