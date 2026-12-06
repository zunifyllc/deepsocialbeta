import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { Post } from "./posts.functions";
import type { Profile } from "./profiles.functions";
export type PeopleProfile = Pick<Profile, "id"|"username"|"display_name"|"avatar_url"|"bio"|"is_verified">;
export type PeopleResult = PeopleProfile & { following: boolean };

const searchSchema = z.object({
  query: z.string().max(100).default(""),
  userLimit: z.number().min(1).max(50).default(5),
  postLimit: z.number().min(1).max(50).default(10),
  postOffset: z.number().min(0).max(500).default(0),
  sort: z.string().default("top"),
});

export interface SearchResults {
  users: PeopleProfile[];
  posts: Post[];
}

export const searchAll = createServerFn({ method: "GET" })
  .validator((input) => searchSchema.parse(input ?? {}))
  .handler(async ({ data }): Promise<SearchResults> => {
    const term = data.query.trim();
    if (!term) return { users: [], posts: [] };

    const { getViewerHiddenAuthorIds } = await import("./privacy-helpers.server");
    const { searchUsers, searchPosts } = await import("./neon/features.server");
    const hidden = await getViewerHiddenAuthorIds();
    const [users, posts] = await Promise.all([
      searchUsers(term.startsWith("@") && term.length > 1 ? term.slice(1) : term, hidden, data.userLimit),
      searchPosts(term, hidden, data.sort, data.postLimit, data.postOffset),
    ]);

    return {
      users: (users ?? []) as unknown as PeopleProfile[],
      posts: (posts ?? []) as unknown as Post[],
    };
  });

/** Public discovery only; never search by private email or phone number. */
export const findPeople = createServerFn({method:"GET"})
 .validator(input=>z.object({query:z.string().trim().max(100).default(""),page:z.number().int().min(0).max(500).default(0)}).parse(input??{}))
 .handler(async({data})=>{
   const {getViewerId,getHiddenAuthorIds}=await import("./privacy-helpers.server");
   const viewer=await getViewerId();
   const hidden=viewer?await getHiddenAuthorIds(viewer):[];
   const term=data.query.replace(/^@/,"").trim();
   if(data.query&&!term)return {users:[] as PeopleResult[],hasMore:false};
   const {findPeopleNeon}=await import("./neon/features.server");
   const rows=await findPeopleNeon(term,hidden,viewer,data.page);
   return {users:rows.slice(0,20),hasMore:rows.length>20};
 });
