import { Component, type ReactNode } from "react";
import { Button } from "@/components/ui/button";

type Props = { path: string; children: ReactNode };

/** Keeps a page that fails to load (no signal, new deploy) from blanking the whole app. */
class PageErrorBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    window.reportError?.(error); // still reaches Sentry
  }

  componentDidUpdate(prev: Props) {
    if (this.state.failed && prev.path !== this.props.path) this.setState({ failed: false });
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="flex min-h-[70dvh] flex-col items-center justify-center gap-4 px-5 text-center">
        <h1 className="title">This page didn't load</h1>
        <p className="max-w-sm text-muted-foreground">Check your connection and try again.</p>
        <Button size="lg" onClick={() => window.location.reload()}>Try again</Button>
      </div>
    );
  }
}

export default PageErrorBoundary;
