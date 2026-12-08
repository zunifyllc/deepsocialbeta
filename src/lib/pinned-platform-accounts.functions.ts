import {createServerFn} from "@tanstack/react-start";
import {PINNED_PLATFORM_IDS} from "./platform-identity";
import type {PeopleProfile} from "./search.functions";

/** Public, verified platform profiles only. Respect both sides of a block and viewer mutes. */
export const getPinnedPlatformAccounts=createServerFn({method:"GET"}).handler(async()=>{
 const {getViewerHiddenAuthorIds}=await import("./privacy-helpers.server");
 const {q}=await import("./neon/core.server");
 const hidden=await getViewerHiddenAuthorIds();
 return q<PeopleProfile>(`select id,username,display_name,avatar_url,bio,is_verified
 from public.profiles
 where id=any($1::uuid[]) and is_verified and not(id=any($2::uuid[]))
 order by array_position($1::uuid[],id)`,[[...PINNED_PLATFORM_IDS],hidden]);
});
