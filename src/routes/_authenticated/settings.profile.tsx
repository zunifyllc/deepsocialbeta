import {ResilientImage} from "@/components/ui/resilient-image";
import { createFileRoute,useRouter } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useState, useRef } from "react";
import { Camera, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { AppShell } from "@/components/layout/app-shell";
import { useAuth } from "@/hooks/use-auth";
import { uploadMediaFile } from "@/lib/media";
import { UnusedUploads } from "@/components/profile/unused-uploads";
import {AccountSecurityPanel} from "@/components/profile/account-security-panel";
import { EmailVerificationPanel } from "@/components/profile/email-verification-panel";
import { AccountDeletionPanel } from "@/components/profile/account-deletion-panel";
import { updateProfile, getCurrentProfile, type Profile } from "@/lib/profiles.functions";
import { useServerFn } from "@tanstack/react-start";

export const Route = createFileRoute("/_authenticated/settings/profile")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Edit profile / DeepSocial" },
      { name: "description", content: "Edit your DeepSocial profile." },
    ],
  }),
  loader: () => getCurrentProfile(),
  component: EditProfilePage,
});

function EditProfilePage() {
  const initial=Route.useLoaderData();
  return <ProfileEditor key={initial.id} initial={initial}/>;
}
function ProfileEditor({initial}:{initial:Profile}) {
  const {user,signOut,refreshProfile}=useAuth();
  const router=useRouter();
  const queryClient = useQueryClient();
  const [profile, setProfile] = useState(initial);
  const [displayName, setDisplayName] = useState(profile?.display_name ?? "");
  const [username, setUsername] = useState(profile?.username ?? "");
  const [bio, setBio] = useState(profile?.bio ?? "");
  const [location, setLocation] = useState(profile?.location ?? "");
  const [website, setWebsite] = useState(profile?.website ?? "");
  const [pronouns, setPronouns] = useState(profile?.pronouns ?? "");
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatar_url ?? "");
  const [bannerUrl, setBannerUrl] = useState(profile?.banner_url ?? "");
  const [isLoading, setIsLoading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [message, setMessage] = useState("");
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);
  const save = useServerFn(updateProfile);

  if (!user || !profile) return null;

  const uploadProfileImage = async (
    e: React.ChangeEvent<HTMLInputElement>,
    purpose: "avatars" | "banners",
  ) => {
    const input = e.currentTarget;
    const file = input.files?.[0];
    if (!file || isUploading || isLoading) return;
    setIsUploading(true);
    setMessage("");
    try {
      const url = await uploadMediaFile(file, user.id, purpose);
      if (purpose === "avatars") setAvatarUrl(url);
      else setBannerUrl(url);
      // Persist the uploaded image immediately without overwriting other unsaved fields.
      const saved=await save({data:purpose==="avatars"?{avatar_url:url}:{banner_url:url}});
      setProfile(saved);
      await refreshProfile();
      await router.invalidate();
      void queryClient.invalidateQueries();
      setMessage("Profile image saved. Other edits still require Save.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Image upload or save failed. If preview is present, try Save.");
    } finally {
      input.value = "";
      setIsUploading(false);
    }
  };

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) =>
    void uploadProfileImage(e, "avatars");

  const handleBannerChange = (e: React.ChangeEvent<HTMLInputElement>) =>
    void uploadProfileImage(e, "banners");

  const handleSave = async () => {
    const normalizedUsername = username.trim().toLowerCase();
    if (isUploading||isLoading)return;
    if (!/^[a-z0-9_]{3,15}$/.test(normalizedUsername)) {
      setMessage("Username must be 3–15 characters: letters, numbers, or underscores.");
      return;
    }
    setIsLoading(true);
    setMessage("");
    try {
      const saved = await save({
        data: {
          username: normalizedUsername,
          display_name: displayName || null,
          bio: bio || null,
          location: location || null,
          website: website || null,
          pronouns: pronouns || null,
          avatar_url: avatarUrl || null,
          banner_url: bannerUrl || null,
        },
      });
      setProfile(saved);
      setUsername(saved.username);
      await refreshProfile();
      await router.invalidate();
      void queryClient.invalidateQueries();
      setMessage(saved.username !== profile.username ? `Profile saved. Your new profile URL is /${saved.username}` : "Profile saved.");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Failed to save profile.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AppShell hideRightSidebar>
      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-background/80 px-4 py-2 backdrop-blur-md">
        <div className="flex items-center gap-4">
          <button onClick={() => window.history.back()} className="rounded-full p-2 transition-colors hover:bg-accent">
            <X className="h-5 w-5" />
          </button>
          <h1 className="text-xl font-bold">Edit profile</h1>
        </div>
        <Button
          onClick={handleSave}
          disabled={isLoading || isUploading}
          className="rounded-md bg-primary px-5 font-bold text-primary-foreground hover:bg-primary/90"
        >
          {isUploading ? "Uploading..." : isLoading ? "Saving..." : "Save"}
        </Button>
      </div>

      <div className="relative h-40 bg-gradient-to-br from-primary/15 via-accent to-muted">
        {bannerUrl && <ResilientImage src={bannerUrl} alt="Profile banner"/>}
        <button
          disabled={isUploading||isLoading} aria-label="Change banner"
          onClick={() => bannerInputRef.current?.click()}
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-black/50 p-2 text-white"
        >
          <Camera className="h-5 w-5" />
        </button>
        <input ref={bannerInputRef} type="file" accept="image/*" className="hidden" onChange={handleBannerChange} />
      </div>

      <div className="flow-root px-4 pb-4 sm:px-6">
        <div className="relative -mt-12 h-28 w-28 overflow-hidden rounded-xl border-4 border-background bg-muted shadow-sm">
          {avatarUrl ? (
            <ResilientImage src={avatarUrl} alt={displayName||username}/>
          ) : (
            <div className="flex h-full w-full items-center justify-center text-3xl font-bold text-muted-foreground">
              {(profile.display_name ?? profile.username).charAt(0).toUpperCase()}
            </div>
          )}
          <button
            disabled={isUploading||isLoading} aria-label="Change profile photo"
            onClick={() => avatarInputRef.current?.click()}
            className="absolute inset-0 flex items-center justify-center bg-black/50 text-white opacity-100 transition-opacity sm:opacity-0 sm:hover:opacity-100"
          >
            <Camera className="h-6 w-6" />
          </button>
          <input ref={avatarInputRef} type="file" accept="image/*" className="hidden" onChange={handleAvatarChange} />
        </div>
      </div>

      <div className="space-y-5 px-4 pb-6 sm:px-6">
        {message && <p className="text-sm text-muted-foreground">{message}</p>}

        <div className="space-y-2">
          <Label htmlFor="displayName">Display name</Label>
          <Input
            id="displayName"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            maxLength={50}
            className="rounded-md border-border bg-background"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="username">Username</Label>
          <div className="flex items-center rounded-md border border-border bg-background focus-within:ring-2 focus-within:ring-ring">
            <span className="pl-3 text-muted-foreground" aria-hidden="true">@</span>
            <Input
              id="username"
              autoComplete="off"
              value={username}
              onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 15))}
              minLength={3}
              maxLength={15}
              aria-describedby="username-help"
              className="border-0 bg-transparent shadow-none focus-visible:ring-0"
            />
          </div>
          <p id="username-help" className="text-xs text-muted-foreground">
            3–15 letters, numbers, or underscores. Your profile link changes when you update this.
          </p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="bio">Bio</Label>
          <Textarea
            id="bio"
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            maxLength={160}
            rows={3}
            className="rounded-md border-border bg-background resize-none"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="pronouns">Pronouns</Label>
          <Input
            id="pronouns"
            value={pronouns}
            onChange={(e) => setPronouns(e.target.value)}
            maxLength={20}
            placeholder="she/her"
            className="rounded-md border-border bg-background"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="location">Location</Label>
          <Input
            id="location"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            maxLength={30}
            className="rounded-md border-border bg-background"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="website">Website</Label>
          <Input
            id="website"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
            placeholder="https://example.com"
            className="rounded-md border-border bg-background"
          />
        </div>

        <EmailVerificationPanel />
        <AccountSecurityPanel/>
        <UnusedUploads />
        <AccountDeletionPanel />

        <Button
          variant="outline"
          onClick={() => signOut()}
          className="w-full rounded-full border-border bg-transparent font-bold text-destructive hover:bg-destructive/10"
        >
          Sign out
        </Button>
      </div>
    </AppShell>
  );
}
