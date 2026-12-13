import { supabase } from '@/integrations/supabase/client';
import type { SignUpWithPasswordCredentials, SignInWithPasswordCredentials } from '@supabase/supabase-js';

// Sign up with email and password
export const signUpWithPassword = async (credentials: SignUpWithPasswordCredentials) => {
  // --- THIS IS THE FIX ---
  // We use the standard supabase.auth.signUp, not the RPC function.
  const result = await supabase.auth.signUp(credentials);
  // --- END FIX ---
  
  // If signup successful, our DB trigger will handle creating the user.
  // The trigger might fail if the username is taken, which is what we want.
  // We just return the result to the UI.
  return result;
};

// Sign in with email and password
export const signInWithPassword = (credentials: SignInWithPasswordCredentials) => {
  return supabase.auth.signInWithPassword(credentials);
};

// Sign in with Google OAuth
export const signInWithGoogle = async (nextPath = '/dashboard') => {
  const result = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${window.location.origin}${nextPath}`,
      queryParams: {
        prompt: 'select_account',
      }
    }
  });

  return result;
};

// Sign out
export const signOut = () => {
  return supabase.auth.signOut();
};

// Password reset: emails a link that lands on /reset-password with a
// recovery session, where the user picks a new password.
export const sendPasswordReset = (email: string) => {
  return supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/reset-password`,
  });
};

export const updatePassword = (password: string) => {
  return supabase.auth.updateUser({ password });
};
