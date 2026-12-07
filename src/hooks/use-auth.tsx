import { getCurrentProfile } from "@/lib/profiles.functions";
import { createContext, useCallback, useContext, useEffect, useState, useRef, type ReactNode } from "react";
import { useRouter } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { authClient } from "@/lib/auth-client";
import type { Profile } from "@/lib/profiles.functions";

export interface AuthUser {
  id: string;
  email: string;
  emailVerified?: boolean;
  name: string;
  image?: string | null;
}

interface AuthContextValue {
  user: AuthUser | null;
  profile: Profile | null;
  isLoading: boolean;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const { data: session, isPending } = authClient.useSession();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = (session?.user as AuthUser | undefined) ?? null;
  const userId = user?.id ?? null;

  const currentUserId=useRef(userId);
  currentUserId.current=userId;
  const requestVersion=useRef(0);
  const loadProfile = useCallback(async () => {
    const id=currentUserId.current;
    if(!id)return;
    const version=++requestVersion.current;
    setProfileLoading(true);
    try {
      const result=await getCurrentProfile() as Profile;
      if(version===requestVersion.current&&currentUserId.current===id&&result.id===id)setProfile(result);
    } catch {
      if(version===requestVersion.current&&currentUserId.current===id)setProfile(null);
    } finally {
      if(version===requestVersion.current)setProfileLoading(false);
    }
  }, []);

  useEffect(() => {
    ++requestVersion.current;
    setProfile(null);
    if (userId) void loadProfile();
    else setProfileLoading(false);
  }, [userId, loadProfile]);

  const signOut = async () => {
    ++requestVersion.current;
    await queryClient.cancelQueries();
    queryClient.clear();
    await authClient.signOut();
    setProfile(null);
    await router.navigate({ to: "/auth", replace: true });
  };

  const refreshProfile = async () => {
    if (userId) await loadProfile();
  };

  return (
    <AuthContext.Provider
      value={{ user, profile:profile?.id===userId?profile:null, isLoading: isPending || profileLoading, signOut, refreshProfile }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
