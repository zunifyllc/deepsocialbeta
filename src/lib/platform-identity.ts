/** Public founder identity labels, tied to immutable profile UUIDs, not names.
 * Display only: this does not grant any administrative permissions.
 */
const TEAM_IDS = new Set([
  "0c103887-61d1-4c2b-ade8-9746916e9b77",
  "8c59dd82-6f4b-4d21-847f-200086f68795",
]);
export function isDeepSocialTeam(profileId:string,verified:boolean|undefined):boolean {
  return verified===true && TEAM_IDS.has(profileId);
}

const OFFICIAL_LABELS:Readonly<Record<string,string>>=Object.freeze({
 "8838657d-cae4-4bdd-9a39-31432497492e":"Official DeepSocial",
 "a62e9045-5c1c-4950-aa84-0bedd63a0ed2":"Official DeepSocial Support",
 "620c8c23-5acd-4163-bda6-5467c5a5208c":"Official Zunify LLC",
});
export function platformIdentityLabel(profileId:string,verified:boolean|undefined):string|null {
 if(verified!==true)return null;
 if(isDeepSocialTeam(profileId,verified))return "DeepSocial Owner & Developer";
 return Object.hasOwn(OFFICIAL_LABELS,profileId)?OFFICIAL_LABELS[profileId]??null:null;
}

/** Stable editorial order for the official team, not a popularity ranking. */
export const PINNED_PLATFORM_IDS = [
 "8838657d-cae4-4bdd-9a39-31432497492e",
 "a62e9045-5c1c-4950-aa84-0bedd63a0ed2",
 "620c8c23-5acd-4163-bda6-5467c5a5208c",
 "0c103887-61d1-4c2b-ade8-9746916e9b77",
 "8c59dd82-6f4b-4d21-847f-200086f68795",
] as const;
