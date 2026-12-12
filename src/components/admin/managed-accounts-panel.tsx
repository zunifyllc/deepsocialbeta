import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  listAdminManagedAccounts,
  listAdminAccountPosts,
  adminUpdateManagedProfile,
  adminCreateManagedPost,
  adminBulkCreateManagedPosts,
  adminEditManagedPost,
  adminDeleteManagedPost,
} from "@/lib/admin-managed-accounts.functions";

type Account = {
  id: string;
  username: string;
  display_name: string | null;
  bio: string | null;
  location: string | null;
  website: string | null;
  avatar_url: string | null;
  banner_url: string | null;
  is_verified: boolean;
  account_type: "official" | "managed";
  post_count: number;
};

type Post = { id: string; content: string; status: string; created_at: string };

function normalizeWebsiteInput(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  return /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed) ? trimmed : `https://${trimmed}`;
}

function buildAccountStarterPost(account: Account): string {
  const name = account.display_name?.trim() || `@${account.username}`;
  const bio = account.bio?.replace(/\s+/g, " ").trim() ?? "";
  const locationSuffix = account.location?.trim() ? ` (${account.location.trim()})` : "";
  const base = bio
    ? `${name}${locationSuffix}: ${bio} Join the conversation on DeepSocial and share your thoughts below! #DeepSocial`
    : `Fresh updates from ${name}${locationSuffix} on DeepSocial! Follow @${account.username} and drop your thoughts below. #DeepSocial`;
  return base.length > 280 ? `${base.slice(0, 277)}...` : base;
}

function parseBulkLines(raw: string, accounts: Account[]): Array<{ profileId: string; content: string }> {
  const byUsername = new Map(accounts.map((a) => [a.username.toLowerCase(), a]));
  const byId = new Map(accounts.map((a) => [a.id, a]));
  const trimmed = raw.trim();
  if (!trimmed) return [];

  if (trimmed.startsWith("[")) {
    const parsed = JSON.parse(trimmed) as Array<{ username?: string; profileId?: string; content?: string }>;
    if (!Array.isArray(parsed)) return [];
    const items: Array<{ profileId: string; content: string }> = [];
    for (const row of parsed) {
      const target = row.profileId
        ? byId.get(row.profileId)
        : row.username
          ? byUsername.get(row.username.replace(/^@/, "").trim().toLowerCase())
          : undefined;
      const content = row.content?.trim() ?? "";
      if (target && content) {
        items.push({ profileId: target.id, content: content.slice(0, 280) });
      }
    }
    return items;
  }

  const items: Array<{ profileId: string; content: string }> = [];
  for (const line of trimmed.split(/\r?\n/)) {
    const sep = line.indexOf("|");
    if (sep === -1) continue;
    const handle = line.slice(0, sep).replace(/^@/, "").trim().toLowerCase();
    const content = line.slice(sep + 1).trim();
    const target = byUsername.get(handle);
    if (target && content) {
      items.push({ profileId: target.id, content: content.slice(0, 280) });
    }
  }
  return items;
}

export function ManagedAccountsPanel() {
  const [selected, setSelected] = useState("");
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [profile, setProfile] = useState({
    display_name: "",
    bio: "",
    location: "",
    website: "",
    avatar_url: "",
    banner_url: "",
  });

  const [bulkMode, setBulkMode] = useState<"batch" | "template">("batch");
  const [bulkInput, setBulkInput] = useState("");
  const [bulkTemplate, setBulkTemplate] = useState(
    "New update from {name} on DeepSocial! {bio} Follow @{username} and join the discussion. #DeepSocial",
  );
  const [includeOfficialInBulk, setIncludeOfficialInBulk] = useState(false);

  const qc = useQueryClient();
  const listFn = useServerFn(listAdminManagedAccounts);
  const postsFn = useServerFn(listAdminAccountPosts);
  const updateFn = useServerFn(adminUpdateManagedProfile);
  const createFn = useServerFn(adminCreateManagedPost);
  const bulkCreateFn = useServerFn(adminBulkCreateManagedPosts);
  const editFn = useServerFn(adminEditManagedPost);
  const deleteFn = useServerFn(adminDeleteManagedPost);

  const accountsQuery = useQuery({
    queryKey: ["admin-managed-accounts"],
    queryFn: () => listFn({}),
  });
  const accounts = (accountsQuery.data ?? []) as Account[];
  const managedAccounts = useMemo(
    () => accounts.filter((a) => a.account_type === "managed"),
    [accounts],
  );
  const bulkTargetAccounts = useMemo(
    () => (includeOfficialInBulk ? accounts : managedAccounts),
    [accounts, managedAccounts, includeOfficialInBulk],
  );

  const filtered = useMemo(
    () =>
      accounts.filter((a) =>
        (a.username + " " + (a.display_name ?? "")).toLowerCase().includes(search.toLowerCase()),
      ),
    [accounts, search],
  );
  const active = accounts.find((a) => a.id === selected) ?? accounts[0];

  useEffect(() => {
    if (active) {
      setProfile({
        display_name: active.display_name ?? "",
        bio: active.bio ?? "",
        location: active.location ?? "",
        website: active.website ?? "",
        avatar_url: active.avatar_url ?? "",
        banner_url: active.banner_url ?? "",
      });
    }
  }, [active?.id]);

  const postsQuery = useQuery({
    queryKey: ["admin-managed-posts", active?.id],
    enabled: !!active,
    queryFn: () => postsFn({ data: { profileId: active!.id } }),
  });

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["admin-managed-accounts"] });
    void qc.invalidateQueries({ queryKey: ["admin-managed-posts"] });
  };

  const profileMutation = useMutation({
    mutationFn: () =>
      updateFn({
        data: {
          profileId: active!.id,
          patch: {
            display_name: profile.display_name.trim() || null,
            bio: profile.bio.trim() || null,
            location: profile.location.trim() || null,
            website: normalizeWebsiteInput(profile.website),
            avatar_url: profile.avatar_url.trim() || null,
            banner_url: profile.banner_url.trim() || null,
          },
        },
      }),
    onSuccess: (updated) => {
      if (updated) {
        setProfile({
          display_name: updated.display_name ?? "",
          bio: updated.bio ?? "",
          location: updated.location ?? "",
          website: updated.website ?? "",
          avatar_url: updated.avatar_url ?? "",
          banner_url: updated.banner_url ?? "",
        });
      }
      toast.success("Profile updated");
      refresh();
    },
    onError: (e) => toast.error(e.message),
  });

  const createMutation = useMutation({
    mutationFn: () => createFn({ data: { profileId: active!.id, content: draft } }),
    onSuccess: () => {
      setDraft("");
      toast.success("Post published");
      refresh();
    },
    onError: (e) => toast.error(e.message),
  });

  const bulkItems = useMemo(() => {
    if (bulkMode === "template") {
      const tpl = bulkTemplate.trim();
      if (!tpl) return [];
      return bulkTargetAccounts
        .map((a) => {
          const content = tpl
            .replace(/\{name\}/g, a.display_name?.trim() || `@${a.username}`)
            .replace(/\{username\}/g, a.username)
            .replace(/\{bio\}/g, a.bio?.replace(/\s+/g, " ").trim() ?? "")
            .replace(/\{location\}/g, a.location?.trim() ?? "")
            .replace(/\s+/g, " ")
            .trim()
            .slice(0, 280);
          return { profileId: a.id, content };
        })
        .filter((i) => i.content.length > 0);
    }
    try {
      return parseBulkLines(bulkInput, accounts);
    } catch {
      return [];
    }
  }, [bulkMode, bulkTemplate, bulkTargetAccounts, bulkInput, accounts]);

  const bulkMutation = useMutation({
    mutationFn: () => bulkCreateFn({ data: { items: bulkItems } }),
    onSuccess: (res) => {
      toast.success(
        `Bulk publish complete: ${res.publishedCount} published${res.failedCount ? `, ${res.failedCount} failed` : ""}`,
      );
      if (bulkMode === "batch" && res.failedCount === 0) setBulkInput("");
      refresh();
    },
    onError: (e) => toast.error(e.message),
  });

  const editMutation = useMutation({
    mutationFn: () => editFn({ data: { profileId: active!.id, postId: editing!, content: editText } }),
    onSuccess: () => {
      setEditing(null);
      toast.success("Post updated");
      refresh();
    },
    onError: (e) => toast.error(e.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (postId: string) => deleteFn({ data: { profileId: active!.id, postId } }),
    onSuccess: () => {
      toast.success("Post deleted");
      refresh();
    },
    onError: (e) => toast.error(e.message),
  });

  const handlePrefillManagedBatch = () => {
    const lines = bulkTargetAccounts.map((a) => `${a.username} | ${buildAccountStarterPost(a)}`);
    setBulkMode("batch");
    setBulkInput(lines.join("\n"));
    toast.success(`Prepared ${lines.length} tailored posts for review`);
  };

  return (
    <section className="space-y-4 p-4" aria-label="Managed account controls">
      <div>
        <h2 className="text-lg font-bold">Official & managed accounts</h2>
        <p className="text-sm text-muted-foreground">
          Manage DeepSocial and DeepSocial Support plus the 50 managed community pages. All actions
          are restricted to these 52 accounts and recorded in the admin audit log.
        </p>
      </div>

      <div className="space-y-3 rounded-xl border border-border p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-bold">50-Account Bulk Publisher</h3>
            <p className="text-xs text-muted-foreground">
              Publish posts across {bulkTargetAccounts.length} accounts in one audited batch.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant={bulkMode === "batch" ? "default" : "outline"}
              onClick={() => setBulkMode("batch")}
            >
              Per-account batch
            </Button>
            <Button
              size="sm"
              variant={bulkMode === "template" ? "default" : "outline"}
              onClick={() => setBulkMode("template")}
            >
              Template mode
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={bulkTargetAccounts.length === 0}
              onClick={handlePrefillManagedBatch}
            >
              Generate {bulkTargetAccounts.length} starter posts
            </Button>
          </div>
        </div>

        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          <input
            type="checkbox"
            checked={includeOfficialInBulk}
            onChange={(e) => setIncludeOfficialInBulk(e.target.checked)}
          />
          Include official accounts (@deepsocial & @deepsocialsupport)
        </label>

        {bulkMode === "batch" ? (
          <Textarea
            value={bulkInput}
            onChange={(e) => setBulkInput(e.target.value)}
            rows={6}
            placeholder={"One per line: username | Post content (max 280 chars)\nOr paste JSON: [{\"username\":\"page1\",\"content\":\"Hello!\"}]"}
          />
        ) : (
          <div className="space-y-1">
            <Textarea
              value={bulkTemplate}
              onChange={(e) => setBulkTemplate(e.target.value)}
              rows={3}
              placeholder="Use {name}, {username}, {bio}, {location} placeholders…"
            />
            <p className="text-xs text-muted-foreground">
              Placeholders: <code>{"{name}"}</code>, <code>{"{username}"}</code>,{" "}
              <code>{"{bio}"}</code>, <code>{"{location}"}</code>
            </p>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-muted-foreground">
            Ready to publish: <strong>{bulkItems.length}</strong>{" "}
            {bulkItems.length === 1 ? "post" : "posts"}
          </span>
          <Button
            disabled={bulkItems.length === 0 || bulkMutation.isPending}
            onClick={() => bulkMutation.mutate()}
          >
            {bulkMutation.isPending
              ? `Publishing ${bulkItems.length} posts…`
              : `Publish ${bulkItems.length} posts`}
          </Button>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-[minmax(220px,1fr)_2fr]">
        <div className="space-y-2">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search 52 accounts…"
          />
          <div className="max-h-[560px] space-y-1 overflow-auto rounded-xl border border-border p-2">
            {accountsQuery.isLoading ? (
              <p>Loading…</p>
            ) : (
              filtered.map((a) => (
                <button
                  key={a.id}
                  onClick={() => {
                    setSelected(a.id);
                    setProfile({
                      display_name: a.display_name ?? "",
                      bio: a.bio ?? "",
                      location: a.location ?? "",
                      website: a.website ?? "",
                      avatar_url: a.avatar_url ?? "",
                      banner_url: a.banner_url ?? "",
                    });
                  }}
                  className={`w-full rounded-lg p-2 text-left hover:bg-muted ${
                    active?.id === a.id ? "bg-muted" : ""
                  }`}
                >
                  <span className="block font-semibold">{a.display_name || a.username}</span>
                  <span className="text-xs text-muted-foreground">
                    @{a.username} · {a.account_type} · {a.post_count} posts
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
        {active && (
          <div className="min-w-0 space-y-4">
            <div className="rounded-xl border border-border p-3">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h3 className="font-bold">{active.display_name}</h3>
                  <p className="text-sm text-muted-foreground">
                    @{active.username} · {active.post_count} posts
                  </p>
                </div>
                <span className="rounded-full bg-muted px-2 py-1 text-xs">
                  {active.account_type}
                </span>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <Input
                  value={profile.display_name}
                  onChange={(e) => setProfile((p) => ({ ...p, display_name: e.target.value }))}
                  placeholder="Display name"
                />
                <Input
                  value={profile.location}
                  onChange={(e) => setProfile((p) => ({ ...p, location: e.target.value }))}
                  placeholder="Location"
                />
                <Input
                  value={profile.website}
                  onChange={(e) => setProfile((p) => ({ ...p, website: e.target.value }))}
                  placeholder="https://example.com"
                />
                <Input
                  value={profile.avatar_url}
                  onChange={(e) => setProfile((p) => ({ ...p, avatar_url: e.target.value }))}
                  placeholder="Avatar image URL"
                />
                <Input
                  value={profile.banner_url}
                  onChange={(e) => setProfile((p) => ({ ...p, banner_url: e.target.value }))}
                  placeholder="Cover image URL"
                />
              </div>
              <Textarea
                value={profile.bio}
                onChange={(e) => setProfile((p) => ({ ...p, bio: e.target.value }))}
                placeholder="Bio"
                className="mt-2"
              />
              <Button
                className="mt-2"
                disabled={profileMutation.isPending}
                onClick={() => profileMutation.mutate()}
              >
                Save profile
              </Button>
            </div>
            <div className="space-y-2 rounded-xl border border-border p-3">
              <h3 className="font-bold">Publish as @{active.username}</h3>
              <Textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                maxLength={280}
                placeholder="Write a post (280 characters)…"
              />
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>{draft.length}/280</span>
                <Button
                  disabled={!draft.trim() || createMutation.isPending}
                  onClick={() => createMutation.mutate()}
                >
                  Publish post
                </Button>
              </div>
            </div>
            <div className="space-y-2">
              <h3 className="font-bold">Recent posts</h3>
              {postsQuery.isLoading ? (
                <p>Loading posts…</p>
              ) : (
                (postsQuery.data as Post[] | undefined)?.map((p) => (
                  <article key={p.id} className="space-y-2 rounded-xl border border-border p-3">
                    <p className="whitespace-pre-wrap text-sm">{p.content}</p>
                    <p className="text-xs text-muted-foreground">
                      {p.status} · {new Date(p.created_at).toLocaleString()}
                    </p>
                    {editing === p.id ? (
                      <>
                        <Textarea value={editText} onChange={(e) => setEditText(e.target.value)} />
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            onClick={() => editMutation.mutate()}
                            disabled={editMutation.isPending}
                          >
                            Save edit
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => setEditing(null)}>
                            Cancel
                          </Button>
                        </div>
                      </>
                    ) : (
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setEditing(p.id);
                            setEditText(p.content);
                          }}
                        >
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => {
                            if (confirm("Delete this managed-account post?"))
                              deleteMutation.mutate(p.id);
                          }}
                        >
                          Delete
                        </Button>
                      </div>
                    )}
                  </article>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
