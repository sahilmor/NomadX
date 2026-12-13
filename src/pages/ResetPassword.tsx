import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { KeyRound } from "lucide-react";
import AuthLayout from "@/components/AuthLayout";
import LoadingSpinner from "@/components/LoadingSpinner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/components/ui/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { updatePassword } from "@/services/auth.service";

/**
 * Target of the password-reset email. Supabase signs the user in with a
 * short-lived recovery session from the link, so we only need the new password.
 */
const ResetPassword = () => {
  const { user, isLoading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (isLoading) return <LoadingSpinner fullscreen text="Checking your reset link..." />;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) return setError("Use at least 8 characters.");
    if (password !== confirm) return setError("Passwords don't match.");
    setSaving(true);
    setError(null);
    const { error } = await updatePassword(password);
    setSaving(false);
    if (error) return setError(error.message);
    toast({ title: "Password updated", description: "You're all set." });
    navigate("/dashboard", { replace: true });
  };

  return (
    <AuthLayout>
      <Card className="w-full border-0 bg-white/90 dark:bg-gray-800/90 backdrop-blur-md shadow-xl rounded-2xl">
        <CardHeader className="text-center p-6 sm:p-8">
          <CardTitle className="text-2xl sm:text-3xl font-extrabold">Choose a new password</CardTitle>
        </CardHeader>
        <CardContent className="p-6 sm:p-8 pt-0">
          {!user ? (
            <div className="space-y-4 text-center">
              <p className="text-sm text-muted-foreground">
                This reset link is invalid or has expired.
              </p>
              <Button asChild className="btn-hero w-full">
                <Link to="/forgot-password">Send a new link</Link>
              </Button>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-5">
              {[
                { id: "password", label: "New password", value: password, set: setPassword },
                { id: "confirm", label: "Confirm password", value: confirm, set: setConfirm },
              ].map((f) => (
                <div className="space-y-2" key={f.id}>
                  <Label htmlFor={f.id}>{f.label}</Label>
                  <div className="relative">
                    <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <Input
                      id={f.id}
                      type="password"
                      autoComplete="new-password"
                      value={f.value}
                      onChange={(e) => f.set(e.target.value)}
                      className="pl-10 h-11"
                      required
                    />
                  </div>
                </div>
              ))}
              {error && <p className="text-sm text-destructive">{error}</p>}
              <Button type="submit" className="btn-hero w-full" disabled={saving}>
                {saving ? "Saving..." : "Update password"}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </AuthLayout>
  );
};

export default ResetPassword;
