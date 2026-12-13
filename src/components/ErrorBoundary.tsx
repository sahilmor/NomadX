import { Component, type ErrorInfo, type ReactNode } from "react";
import { Button } from "@/components/ui/button";

type Props = { children: ReactNode };
type State = { error: Error | null };

/**
 * Catches render crashes so one broken component shows a recovery screen
 * instead of blanking the whole app. Hook an error tracker (e.g. Sentry)
 * into componentDidCatch when one is added.
 */
class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Unhandled UI error:", error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;

    // A stale tab after a deploy requests chunk files that no longer exist.
    const isStaleBuild = /Loading chunk|dynamically imported module|Importing a module script failed/i.test(
      this.state.error.message
    );

    return (
      <div className="min-h-screen flex items-center justify-center bg-background px-4">
        <div className="max-w-md text-center space-y-4">
          <h1 className="text-2xl font-bold">
            {isStaleBuild ? "NomadX was updated" : "Something went wrong"}
          </h1>
          <p className="text-sm text-muted-foreground">
            {isStaleBuild
              ? "Reload to get the latest version."
              : "This page hit an unexpected error. Your trip data is safe. Try reloading."}
          </p>
          <div className="flex justify-center gap-2">
            <Button className="btn-hero" onClick={() => window.location.reload()}>
              Reload
            </Button>
            <Button variant="outline" onClick={() => (window.location.href = "/dashboard")}>
              Go to dashboard
            </Button>
          </div>
        </div>
      </div>
    );
  }
}

export default ErrorBoundary;
