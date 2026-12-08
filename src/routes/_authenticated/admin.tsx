import {SupportTickets} from "@/components/support/support-tickets";
import {useAuth} from "@/hooks/use-auth";
import {ResilientImage} from "@/components/ui/resilient-image";
import { ManagedPageAccountsPanel } from "@/components/admin/managed-page-accounts-panel";
import { ResourceMonitoringPanel } from "@/components/admin/resource-monitoring-panel";
import {PlatformSettingsPanel} from "@/components/admin/platform-settings-panel";
import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/layout/app-shell";
import { AccountDeletionQueue } from "@/components/admin/account-deletion-queue";
import {ProfileReportsPanel} from "@/components/admin/profile-reports-panel";
import {MessageReportsPanel} from "@/components/admin/message-reports-panel";
import { ModerationPanel } from "@/components/admin/moderation-panel";
import { ModerationAudit, SuspensionControl } from "@/components/admin/safety-panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { getAllUsers, getAdminOverview, getMyAdminStatus, unverifyUser, verifyUser } from "@/lib/admin.functions";

export const Route = createFileRoute("/_authenticated/admin")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Admin · Dashboard — DeepSocial" },
      { name: "description", content: "Manage users, verification badges and platform analytics." },
      { property: "og:title", content: "Admin · Verification — DeepSocial" },
      { property: "og:description", content: "Manage users, verification badges and platform analytics." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminPage,
});

function VerifiedTick() {
  return (
    <svg className="h-4 w-4 flex-shrink-0 text-primary" fill="currentColor" viewBox="0 0 24 24">
      <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" />
    </svg>
  );
}

function AdminPage() {
  const {user}=useAuth();
  const [section,setSection]=useState<"overview"|"users"|"moderation"|"settings"|"support"|"privacy"|"resources"|"managed-pages">("overview");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const pageSize = 25;
  const debounced = useDebouncedValue(search, 300);
  const queryClient = useQueryClient();

  const fetchStatus = useServerFn(getMyAdminStatus);
  const fetchOverview = useServerFn(getAdminOverview);
  const fetchUsers = useServerFn(getAllUsers);
  const verify = useServerFn(verifyUser);
  const unverify = useServerFn(unverifyUser);

  const { data: status, isLoading: statusLoading } = useQuery({
    queryKey: ["admin-status",user?.id],
    enabled:!!user,
    queryFn: () => fetchStatus({}),
  });

  const { data: overview, isError: overviewError, isLoading: overviewLoading } = useQuery({
    queryKey: ["admin-overview",user?.id],
    queryFn: () => fetchOverview({}),
    enabled: status?.isAdmin === true&&section==="overview",
    staleTime: 30_000,
  });

  const { data: users, isLoading, isError: usersError } = useQuery({
    queryKey: ["admin-users",user?.id, debounced, page],
    queryFn: () => fetchUsers({ data: { search: debounced || undefined, page, pageSize } }),
    enabled: status?.isAdmin === true&&section==="users",
  });

  const toggle = useMutation({
    mutationFn: ({ userId, next }: { userId: string; next: boolean }) =>
      next ? verify({ data: { userId } }) : unverify({ data: { userId } }),
    onSuccess: (row) => {
      toast.success(row.is_verified ? `@${row.username} is now verified` : `@${row.username} is no longer verified`);
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
    },
    onError: () => toast.error("Could not update verification"),
  });

  return (
    <AppShell>
      <div className="sticky top-0 z-10 flex items-center gap-3 border-b border-border bg-background/80 px-4 py-3 backdrop-blur-md">
        <ShieldCheck className="h-5 w-5 text-primary" />
        <h1 className="text-xl font-bold">Admin dashboard</h1>
      </div>

      {statusLoading ? (
        <p className="p-6 text-muted-foreground">Checking permissions…</p>
      ) : !status?.isAdmin ? (
        <p className="p-6 text-muted-foreground">You don’t have access to this page.</p>
      ) : (
        <>
          <nav aria-label="Admin sections" className="flex flex-wrap gap-2 border-b border-border p-3">{(["overview","users","moderation","settings","support","privacy","resources","managed-pages"] as const).map(s=><Button key={s} size="sm" variant={section===s?"default":"outline"} aria-pressed={section===s} onClick={()=>setSection(s)}>{s==="privacy"?"Account deletion":s==="managed-pages"?"Managed pages":s.charAt(0).toUpperCase()+s.slice(1)}</Button>)}</nav>
          {section==="overview"&&<section aria-label="Platform analytics" className="border-b border-border p-4">
            <h2 className="mb-3 text-lg font-bold">Platform overview</h2>
            {overviewLoading ? <p className="text-sm text-muted-foreground">Loading analytics…</p> : overviewError || !overview ? <p role="alert" className="text-sm text-destructive">Analytics could not be loaded.</p> : (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {([
                  ["Users", overview.users], ["Verified users", overview.verified], ["New users · 7 days", overview.new_users_7d],
                  ["Published posts", overview.posts], ["Replies", overview.replies], ["Scheduled posts", overview.scheduled],
                  ["Likes", overview.likes], ["Follows", overview.follows], ["Reposts", overview.reposts],
                ] as const).map(([label, value]) => (
                  <div key={label} className="rounded-xl border border-border p-3">
                    <p className="text-xs text-muted-foreground">{label}</p>
                    <p className="mt-1 text-xl font-bold tabular-nums">{value.toLocaleString()}</p>
                  </div>
                ))}
              </div>
            )}
          </section>}
          {section==="settings"&&<PlatformSettingsPanel/>}
          {section==="resources"&&<ResourceMonitoringPanel/>}
          {section==="managed-pages"&&<ManagedPageAccountsPanel/>}
          {section==="moderation"&&<><ModerationPanel/><MessageReportsPanel/><ProfileReportsPanel/><ModerationAudit/></>}
          {section==="support"&&<SupportTickets admin/>}
          {section==="privacy"&&<AccountDeletionQueue/>}
          {section==="users"&&<>
          <div className="border-b border-border p-4">
            <h2 className="mb-3 text-lg font-bold">User management</h2>
            <Input
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(0); }}
              placeholder="Search users by name or @username"
              className="rounded-full"
            />
          </div>

          {isLoading ? (
            <p className="p-6 text-muted-foreground">Loading users…</p>
          ) : usersError ? (
            <p role="alert" className="p-6 text-destructive">Users could not be loaded.</p>
          ) : !users?.length ? (
            <p className="p-6 text-muted-foreground">No users found.</p>
          ) : (
            <ul>
              {users.map((u) => (
                <li key={u.id} className="flex items-center gap-3 border-b border-border px-4 py-3">
                  <div className="h-10 w-10 flex-shrink-0 overflow-hidden rounded-full bg-muted">
                    {u.avatar_url ? (
                      <ResilientImage src={u.avatar_url} alt={u.display_name ?? u.username}/>
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-sm font-bold text-muted-foreground">
                        {(u.display_name ?? u.username).charAt(0).toUpperCase()}
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <Link
                      to="/$username"
                      params={{ username: u.username }}
                      className="flex items-center gap-1 font-bold hover:underline"
                    >
                      <span className="truncate">{u.display_name ?? u.username}</span>
                      {u.is_verified && <VerifiedTick />}
                    </Link>
                    <p className="truncate text-sm text-muted-foreground">@{u.username}</p>
                    {u.social_suspended && <p className="text-xs text-destructive">Social activity suspended</p>}
                  </div>
                  <SuspensionControl userId={u.id} username={u.username} active={!!u.social_suspended} isAdmin={!!u.is_admin} />
                  <Button
                    variant={u.is_verified ? "outline" : "default"}
                    className="rounded-full font-bold"
                    disabled={toggle.isPending}
                    onClick={() => toggle.mutate({ userId: u.id, next: !u.is_verified })}
                  >
                    {u.is_verified ? "Unverify" : "Verify"}
                  </Button>
                </li>
              ))}
            </ul>
          )}
          <nav aria-label="User list pagination" className="flex items-center justify-between border-t border-border p-4">
            <Button variant="outline" disabled={page === 0 || isLoading} onClick={() => setPage((p) => Math.max(0, p - 1))}>Previous</Button>
            <span className="text-sm text-muted-foreground">Page {page + 1}</span>
            <Button variant="outline" disabled={isLoading || usersError || (users?.length ?? 0) < pageSize} onClick={() => setPage((p) => p + 1)}>Next</Button>
          </nav></>}
        </>
      )}
    </AppShell>
  );
}
