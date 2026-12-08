import {ResilientImage} from "@/components/ui/resilient-image";
import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, Calendar, MapPin, Link as LinkIcon, Users } from "lucide-react";
import { format } from "date-fns";
import { useAuth } from "@/hooks/use-auth";
import { FollowButton } from "./follow-button";
import {FollowListDialog} from "./follow-list-dialog";
import type {FollowListKind} from "@/lib/follow-lists.functions";
import { MessageButton } from "@/components/messages/message-button";
import { AddToListMenu } from "@/components/lists/add-to-list-menu";
import { Button } from "@/components/ui/button";
import { useQuery } from "@tanstack/react-query";
import { getFollowStatus } from "@/lib/follows.functions";
import { PrivacyMenu, useRelationshipState } from "./privacy-menu";

interface Profile {
  id: string;
  username: string;
  display_name: string | null;
  bio: string | null;
  avatar_url: string | null;
  banner_url: string | null;
  location: string | null;
  website: string | null;
  pronouns?: string | null;
  blockState?: "by-me" | "by-them" | null;
  created_at: string;
  is_verified?: boolean;
}

export type ProfileTab = "posts" | "replies" | "media" | "reposts" | "likes";

interface ProfileHeaderProps {
  profile: Profile;
  followingCount: number;
  followersCount: number;
  activeTab: ProfileTab;
  onTabChange: (tab: ProfileTab) => void;
}

export function ProfileHeader({
  profile,
  followingCount,
  followersCount,
  activeTab,
  onTabChange,
}: ProfileHeaderProps) {
  const { user } = useAuth();
  const isOwner = user?.id === profile.id;
  const managedPage = !profile.is_verified && (profile.display_name??"").endsWith(" (Unofficial)") && (profile.bio??"").includes("Run by DeepSocial; not affiliated");
  const profileName = managedPage ? (profile.display_name??profile.username).replace(/ \(Unofficial\)$/, "") : profile.display_name??profile.username;
  const [followList,setFollowList]=useState<FollowListKind|null>(null);
  useEffect(()=>setFollowList(null),[profile.id]);


  const { data: privacyState } = useRelationshipState(profile.id);
  const blocked = !!profile.blockState || !!privacyState?.isBlocked || !!privacyState?.blockedByThem;

  const { data: relationship } = useQuery({
    queryKey: ["follow-status", user?.id, profile.id],
    queryFn: () => getFollowStatus({ data: { followingId: profile.id } }),
    enabled: !!user && !isOwner,
  });

  return (
    <div className="border-b border-border">
      <div className="sticky top-0 z-10 flex items-center gap-4 bg-background/80 px-4 py-2 backdrop-blur-md">
        <Link to="/home" className="rounded-full p-2 transition-colors hover:bg-accent">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-xl font-bold leading-tight">{profileName}</h1>
          {managedPage && <span className="text-xs font-semibold text-muted-foreground">Independent page · Managed by DeepSocial</span>}
          <p className="text-sm text-muted-foreground">@{profile.username}</p>
        </div>
      </div>

      <div className="relative h-32 overflow-hidden bg-gradient-to-br from-primary/15 via-accent to-muted sm:h-48">
        {profile.banner_url && (
          <ResilientImage
            src={profile.banner_url}
            alt=""
            className="h-full w-full object-cover"
          />
        )}
      </div>

      <div className="flow-root px-4 pb-5 sm:px-6">
        <div className="grid grid-cols-[auto_minmax(0,1fr)] items-end gap-3">
        <div data-testid="profile-avatar" className="relative -mt-10 h-24 w-24 shrink-0 overflow-hidden rounded-xl border-4 border-background bg-muted shadow-sm sm:-mt-14 sm:h-32 sm:w-32">
          {profile.avatar_url ? (
            <ResilientImage
              src={profile.avatar_url}
              alt={profile.display_name ?? profile.username}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-3xl font-bold text-muted-foreground">
              {(profile.display_name ?? profile.username).charAt(0).toUpperCase()}
            </div>
          )}
        </div>

        <div className="flex min-w-0 flex-wrap justify-end gap-2 pt-3">
          {isOwner ? (
            <>
              <Link to="/analytics/profile/$username" params={{ username: profile.username }}>
                <Button variant="outline" className="rounded-md border-border bg-transparent font-bold text-foreground hover:bg-accent">
                  Analytics
                </Button>
              </Link>
              <Link to="/settings/profile">
                <Button variant="outline" className="rounded-full border-border bg-transparent font-bold text-foreground hover:bg-accent">
                  Edit profile
                </Button>
              </Link>
            </>
          ) : (
            <>
              <PrivacyMenu userId={profile.id} username={profile.username} />
              {!blocked && (
                <>
                  <AddToListMenu userId={profile.id} />
                  <MessageButton userId={profile.id} />
                  <FollowButton userId={profile.id} />
                </>
              )}
            </>
          )}
        </div>

        </div>

        <div data-testid="profile-name" className="mt-4 min-w-0">
          <h2 className="break-words text-xl font-bold leading-tight sm:text-2xl">
            {profileName}
            {profile.is_verified && (
              <svg className="ml-1 inline h-5 w-5 text-primary" fill="currentColor" viewBox="0 0 24 24">
                <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" />
              </svg>
            )}
          </h2>
          {managedPage && <p className="mt-1 text-xs font-semibold text-muted-foreground">Independent page · Managed by DeepSocial</p>}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <p className="break-all text-muted-foreground">@{profile.username}</p>
            {profile.pronouns && (
              <>
                <span className="text-muted-foreground">·</span>
                <span className="text-muted-foreground">{profile.pronouns}</span>
              </>
            )}
            {relationship?.followedBy && (
              <span className="flex items-center gap-1 rounded bg-muted px-1.5 py-0.5 text-xs font-medium text-muted-foreground">
                {relationship.following ? (
                  <>
                    <Users className="h-3 w-3" /> You follow each other
                  </>
                ) : (
                  "Follows you"
                )}
              </span>
            )}
          </div>
        </div>

        {profile.bio && <p className="mt-3 whitespace-pre-wrap text-[15px]">{profile.bio}</p>}

        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
          {profile.location && (
            <span className="flex items-center gap-1">
              <MapPin className="h-4 w-4" />
              {profile.location}
            </span>
          )}
          {profile.website && (
            <a
              href={profile.website}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 text-primary hover:underline"
            >
              <LinkIcon className="h-4 w-4" />
              {profile.website.replace(/^https?:\/\//, "")}
            </a>
          )}
          <span className="flex items-center gap-1">
            <Calendar className="h-4 w-4" />
            Joined {format(new Date(profile.created_at), "MMMM yyyy")}
          </span>
        </div>

        <div className="mt-3 flex gap-4 text-sm">
          <button type="button" disabled={blocked} onClick={()=>setFollowList("following")} className="rounded-md px-2 py-1 hover:bg-accent disabled:cursor-not-allowed disabled:opacity-60"><span className="font-bold text-foreground">{followingCount}</span>{" "}<span className="text-muted-foreground">Following</span></button>
          <button type="button" disabled={blocked} onClick={()=>setFollowList("followers")} className="rounded-md px-2 py-1 hover:bg-accent disabled:cursor-not-allowed disabled:opacity-60"><span className="font-bold text-foreground">{followersCount}</span>{" "}<span className="text-muted-foreground">Followers</span></button>
          {followList&&!blocked&&<FollowListDialog key={profile.id+followList} userId={profile.id} username={profile.username} initialKind={followList} onClose={()=>setFollowList(null)}/>}

        </div>
      </div>

      <div className="mt-1 flex overflow-x-auto border-b border-border">
        {(["posts", "replies", "media", "reposts", "likes"] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => onTabChange(tab)}
            className={`relative min-w-14 flex-1 px-2 py-3 text-center text-sm font-medium capitalize transition-colors hover:bg-accent/50 ${
              activeTab === tab ? "font-bold text-foreground" : "text-muted-foreground"
            }`}
          >
            {tab}
            {activeTab === tab && <div className="absolute bottom-0 left-1/2 h-0.5 w-10 -translate-x-1/2 rounded-sm bg-primary" />}
          </button>
        ))}
      </div>
    </div>
  );
}
