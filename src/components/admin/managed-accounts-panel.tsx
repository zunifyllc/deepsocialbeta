import {useEffect,useMemo,useState} from "react";
import {useMutation,useQuery,useQueryClient} from "@tanstack/react-query";
import {useServerFn} from "@tanstack/react-start";
import {toast} from "sonner";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {Textarea} from "@/components/ui/textarea";
import {listAdminManagedAccounts,listAdminAccountPosts,adminUpdateManagedProfile,adminCreateManagedPost,adminEditManagedPost,adminDeleteManagedPost} from "@/lib/admin-managed-accounts.functions";

type Account = {id:string;username:string;display_name:string|null;bio:string|null;location:string|null;website:string|null;avatar_url:string|null;banner_url:string|null;is_verified:boolean;account_type:"official"|"managed";post_count:number};
type Post = {id:string;content:string;status:string;created_at:string};
export function ManagedAccountsPanel(){
 const [selected,setSelected]=useState(""); const [search,setSearch]=useState(""); const [draft,setDraft]=useState(""); const [editing,setEditing]=useState<string|null>(null); const [editText,setEditText]=useState("");
 const [profile,setProfile]=useState({display_name:"",bio:"",location:"",website:"",avatar_url:"",banner_url:""});
 const qc=useQueryClient();
 const listFn=useServerFn(listAdminManagedAccounts),postsFn=useServerFn(listAdminAccountPosts);
 const updateFn=useServerFn(adminUpdateManagedProfile),createFn=useServerFn(adminCreateManagedPost),editFn=useServerFn(adminEditManagedPost),deleteFn=useServerFn(adminDeleteManagedPost);
 const accountsQuery=useQuery({queryKey:["admin-managed-accounts"],queryFn:()=>listFn({})});
 const accounts=(accountsQuery.data??[]) as Account[];
 const filtered=useMemo(()=>accounts.filter(a=>(a.username+" "+(a.display_name??"")).toLowerCase().includes(search.toLowerCase())),[accounts,search]);
 const active=accounts.find(a=>a.id===selected)??accounts[0];
 useEffect(()=>{if(active)setProfile({display_name:active.display_name??"",bio:active.bio??"",location:active.location??"",website:active.website??"",avatar_url:active.avatar_url??"",banner_url:active.banner_url??""});},[active?.id]);
 const postsQuery=useQuery({queryKey:["admin-managed-posts",active?.id],enabled:!!active,queryFn:()=>postsFn({data:{profileId:active!.id}})});
 const refresh=()=>{void qc.invalidateQueries({queryKey:["admin-managed-accounts"]});void qc.invalidateQueries({queryKey:["admin-managed-posts"]});};
 const profileMutation=useMutation({mutationFn:()=>updateFn({data:{profileId:active!.id,patch:{display_name:profile.display_name||null,bio:profile.bio||null,location:profile.location||null,website:profile.website||null,avatar_url:profile.avatar_url||null,banner_url:profile.banner_url||null}}}),onSuccess:()=>{toast.success("Profile updated");refresh();},onError:e=>toast.error(e.message)});
 const createMutation=useMutation({mutationFn:()=>createFn({data:{profileId:active!.id,content:draft}}),onSuccess:()=>{setDraft("");toast.success("Post published");refresh();},onError:e=>toast.error(e.message)});
 const editMutation=useMutation({mutationFn:()=>editFn({data:{profileId:active!.id,postId:editing!,content:editText}}),onSuccess:()=>{setEditing(null);toast.success("Post updated");refresh();},onError:e=>toast.error(e.message)});
 const deleteMutation=useMutation({mutationFn:(postId:string)=>deleteFn({data:{profileId:active!.id,postId}}),onSuccess:()=>{toast.success("Post deleted");refresh();},onError:e=>toast.error(e.message)});
 return <section className="space-y-4 p-4" aria-label="Managed account controls">
  <div><h2 className="text-lg font-bold">Official & managed accounts</h2><p className="text-sm text-muted-foreground">Manage DeepSocial and DeepSocial Support plus the 50 managed community pages. All actions are restricted to these 52 accounts and recorded in the admin audit log.</p></div>
  <div className="grid gap-3 md:grid-cols-[minmax(220px,1fr)_2fr]">
   <div className="space-y-2"><Input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search 52 accounts…"/><div className="max-h-[560px] space-y-1 overflow-auto rounded-xl border border-border p-2">{accountsQuery.isLoading?<p>Loading…</p>:filtered.map(a=><button key={a.id} onClick={()=>{setSelected(a.id);setProfile({display_name:a.display_name??"",bio:a.bio??"",location:a.location??"",website:a.website??"",avatar_url:a.avatar_url??"",banner_url:a.banner_url??""});}} className={`w-full rounded-lg p-2 text-left hover:bg-muted ${active?.id===a.id?"bg-muted":""}`}><span className="block font-semibold">{a.display_name||a.username}</span><span className="text-xs text-muted-foreground">@{a.username} · {a.account_type}</span></button>)}</div></div>
   {active&&<div className="min-w-0 space-y-4">
    <div className="rounded-xl border border-border p-3"><div className="mb-3 flex items-center justify-between"><div><h3 className="font-bold">{active.display_name}</h3><p className="text-sm text-muted-foreground">@{active.username} · {active.post_count} posts</p></div><span className="rounded-full bg-muted px-2 py-1 text-xs">{active.account_type}</span></div>
     <div className="grid gap-2 sm:grid-cols-2"><Input value={profile.display_name} onChange={e=>setProfile(p=>({...p,display_name:e.target.value}))} placeholder="Display name"/><Input value={profile.location} onChange={e=>setProfile(p=>({...p,location:e.target.value}))} placeholder="Location"/><Input value={profile.website} onChange={e=>setProfile(p=>({...p,website:e.target.value}))} placeholder="Website URL"/><Input value={profile.avatar_url} onChange={e=>setProfile(p=>({...p,avatar_url:e.target.value}))} placeholder="Avatar image URL"/><Input value={profile.banner_url} onChange={e=>setProfile(p=>({...p,banner_url:e.target.value}))} placeholder="Cover image URL"/></div>
     <Textarea value={profile.bio} onChange={e=>setProfile(p=>({...p,bio:e.target.value}))} placeholder="Bio" className="mt-2"/>
     <Button disabled={profileMutation.isPending} onClick={()=>profileMutation.mutate()}>Save profile</Button>
    </div>
    <div className="rounded-xl border border-border p-3 space-y-2"><h3 className="font-bold">Publish as @{active.username}</h3><Textarea value={draft} onChange={e=>setDraft(e.target.value)} maxLength={280} placeholder="Write a post (280 characters)…"/><div className="flex justify-between text-xs text-muted-foreground"><span>{draft.length}/280</span><Button disabled={!draft.trim()||createMutation.isPending} onClick={()=>createMutation.mutate()}>Publish post</Button></div></div>
    <div className="space-y-2"><h3 className="font-bold">Recent posts</h3>{postsQuery.isLoading?<p>Loading posts…</p>:(postsQuery.data as Post[]|undefined)?.map(p=><article key={p.id} className="space-y-2 rounded-xl border border-border p-3"><p className="whitespace-pre-wrap text-sm">{p.content}</p><p className="text-xs text-muted-foreground">{p.status} · {new Date(p.created_at).toLocaleString()}</p>{editing===p.id?<><Textarea value={editText} onChange={e=>setEditText(e.target.value)}/><div className="flex gap-2"><Button size="sm" onClick={()=>editMutation.mutate()} disabled={editMutation.isPending}>Save edit</Button><Button size="sm" variant="outline" onClick={()=>setEditing(null)}>Cancel</Button></div></>:<div className="flex gap-2"><Button size="sm" variant="outline" onClick={()=>{setEditing(p.id);setEditText(p.content);}}>Edit</Button><Button size="sm" variant="destructive" onClick={()=>{if(confirm("Delete this managed-account post?"))deleteMutation.mutate(p.id);}}>Delete</Button></div>}</article>)}</div>
   </div>}
  </div>
 </section>;
}
