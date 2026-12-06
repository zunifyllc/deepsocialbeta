#!/usr/bin/env node
// Offline operator command. Never deploy Neon management keys to Vercel.
// Requires Node 24 and installed project dependencies. Default is read-only.
import {neon} from "@neondatabase/serverless";
const args=process.argv.slice(2);
const target=args.find(a=>a.startsWith("--user-id="))?.slice(10);
const execute=args.includes("--execute");
const required=(key)=>{const v=process.env[key];if(!v)throw Error("Missing "+key);return v;};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const host=u=>new URL(u).hostname.replace("-pooler.","." );
async function main(){
 if(!target||!uuid.test(target))throw Error("Specify a single --user-id=<UUID>.");
 const appUrl=required("ERASURE_DATABASE_URL"),authUrl=required("ERASURE_AUTH_DATABASE_URL");
 if(host(appUrl)!==host(authUrl)||new URL(appUrl).pathname!=="/deepsocial"||new URL(authUrl).pathname!=="/neondb")throw Error("Both database URLs must be for the same Neon branch, deepsocial and neondb.");
 const app=neon(appUrl),auth=neon(authUrl);
 const [state]=await app`select state from public.account_erasure_jobs where user_id=${target}::uuid`;
 const [plan]=await app`select public.account_erasure_blockers(${target}::uuid) as blockers`;
 const [identity]=await auth`select exists(select 1 from neon_auth."user" where id::text=${target}) as auth_exists,exists(select 1 from neon_auth.account where "userId"::text=${target}) as credentials_exist,exists(select 1 from neon_auth.session where "userId"::text=${target}) as sessions_exist`;
 console.log(JSON.stringify({mode:execute?"execute":"dry-run",state:state?.state??"not_started",blockers:plan.blockers,identity}));
 if(!execute||state?.state==="completed")return;
 if(process.env.ERASURE_EXECUTION_ENABLED!=="true"||!args.includes("--confirm=ERASE:"+target))throw Error("Execution disabled or exact confirmation missing.");
 if(plan.blockers.length)throw Error("Resolve blockers before execution.");
 const project=required("ERASURE_NEON_PROJECT_ID"),branch=required("ERASURE_NEON_BRANCH_ID"),apiKey=required("ERASURE_NEON_API_KEY");
 if(project!=="patient-leaf-98302482"||!["br-cold-band-b3f0dbnu","br-raspy-hat-b3eysfrc"].includes(branch))throw Error("Unexpected project or branch.");
 // Verify endpoint association with the management API, without printing credentials.
 const endpointResponse=await fetch("https://console.neon.tech/api/v2/projects/"+project+"/branches/"+branch+"/endpoints",{headers:{Authorization:"Bearer "+apiKey},signal:AbortSignal.timeout(15000)});
 if(!endpointResponse.ok)throw Error("Cannot verify selected branch endpoints.");
 const endpointData=await endpointResponse.json();
 if(!Array.isArray(endpointData.endpoints)||!endpointData.endpoints.some(e=>typeof e.host==="string"&&e.host.replace("-pooler.",".")===host(appUrl)))throw Error("Database host does not match verified branch endpoint.");
 await app`select public.prepare_account_erasure(${target}::uuid)`;
 // Prepare is durable and denies new app sessions. Resume if the provider fails.
 const [currentIdentity]=await auth`select exists(select 1 from neon_auth."user" where id::text=${target}) as auth_exists`;
 if(currentIdentity.auth_exists){
  const result=await fetch("https://console.neon.tech/api/v2/projects/"+project+"/branches/"+branch+"/auth/users/"+target,{method:"DELETE",headers:{Authorization:"Bearer "+apiKey},signal:AbortSignal.timeout(15000)});
  if(!result.ok)throw Error("Managed Auth deletion not confirmed; job remains prepared for review.");
 }
 const [after]=await auth`select exists(select 1 from neon_auth."user" where id::text=${target}) or exists(select 1 from neon_auth.account where "userId"::text=${target}) or exists(select 1 from neon_auth.session where "userId"::text=${target}) as remaining`;
 if(after.remaining)throw Error("Managed identity or session records remain; do not finalize.");
 await app`select public.finalize_account_erasure(${target}::uuid)`;
 console.log("Eligible primary-data erasure completed. Retention/backups and any separately held records still need operator review.");
}
main().catch(err=>{console.error("Erasure stopped:",err instanceof Error?err.message.replace(/postgres(?:ql)?:\/\/\S+/gi,"[redacted connection]"):"unknown error");process.exitCode=1;});
