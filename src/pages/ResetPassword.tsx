import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import AuthLayout from "@/components/AuthLayout";
import LoadingSpinner from "@/components/LoadingSpinner";
import { useToast } from "@/components/ui/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";

/**
 * /forgot-password: ask for the email and send a reset link.
 * /reset-password: the link signs the user in for recovery; pick a new password.
 */
const ResetPassword = () => {
  const forgot = useLocation().pathname === "/forgot-password";
  const { user, isLoading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const sendLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setBusy(false);
    // Same message whether or not the account exists, so the form can't be
    // used to find out who has an account. Rate limits are the exception.
    if (error && error.code === "over_email_send_rate_limit") {
      toast({ title: "Too many emails", description: "Please wait a few minutes and try again.", variant: "destructive" });
      return;
    }
    setSent(true);
  };

  const savePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirm) {
      toast({ title: "Passwords don't match", variant: "destructive" });
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      toast({ title: "Couldn't update password", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "Password updated", description: "You're signed in." });
    navigate("/dashboard", { replace: true });
  };

  if (!forgot && isLoading) return <LoadingSpinner fullscreen text="Checking your link..." />;

  let title: string;
  let body: React.ReactNode;
  if (forgot && sent) {
    title = "Check your email";
    body = (
      <p className="text-center text-muted-foreground">
        If an account exists for <b>{email.trim()}</b>, we've sent a link to reset your password. It can take a
        minute; check spam too.
      </p>
    );
  } else if (forgot) {
    title = "Forgot password?";
    body = (
      <form onSubmit={sendLink} className="space-y-5">
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" autoComplete="email" placeholder="name@example.com" value={email}
            onChange={(e) => setEmail(e.target.value)} className="h-11" required />
        </div>
        <Button type="submit" className="w-full h-11" disabled={busy}>
          {busy ? "Sending..." : "Send reset link"}
        </Button>
      </form>
    );
  } else if (!user) {
    title = "Link expired";
    body = (
      <p className="text-center text-muted-foreground">
        This reset link has expired or was already used.{" "}
        <Link to="/forgot-password" className="font-semibold text-blue-600 hover:underline">Send a new one</Link>
      </p>
    );
  } else {
    title = "Choose a new password";
    body = (
      <form onSubmit={savePassword} className="space-y-5">
        <div className="space-y-2">
          <Label htmlFor="password">New password</Label>
          <Input id="password" type="password" autoComplete="new-password" minLength={6} value={password}
            onChange={(e) => setPassword(e.target.value)} className="h-11" required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="confirm">Confirm password</Label>
          <Input id="confirm" type="password" autoComplete="new-password" minLength={6} value={confirm}
            onChange={(e) => setConfirm(e.target.value)} className="h-11" required />
        </div>
        <Button type="submit" className="w-full h-11" disabled={busy}>
          {busy ? "Saving..." : "Save password"}
        </Button>
      </form>
    );
  }

  return (
    <AuthLayout>
      <Card className="w-full max-w-md border-0 bg-white/90 dark:bg-gray-800/90 backdrop-blur-md shadow-xl rounded-2xl mx-4 sm:mx-0">
        <CardHeader className="text-center p-6 sm:p-8">
          <CardTitle className="text-2xl sm:text-3xl font-extrabold">{title}</CardTitle>
        </CardHeader>
        <CardContent className="p-6 sm:p-8 pt-0">
          {body}
          <p className="mt-6 text-center text-sm">
            <Link to="/login" className="font-semibold text-blue-600 hover:underline">Back to login</Link>
          </p>
        </CardContent>
      </Card>
    </AuthLayout>
  );
};

export default ResetPassword;
