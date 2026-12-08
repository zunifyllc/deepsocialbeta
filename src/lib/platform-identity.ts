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
