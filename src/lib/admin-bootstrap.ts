/** Authenticated user comes exclusively from Neon Auth's server-side session. */
export function canBootstrapAdmin(user:{id:string;email:string;emailVerified?:boolean|undefined},config:{id?:string|undefined;email?:string|undefined}){
 return Boolean(config.id&&config.email&&user.id===config.id&&user.emailVerified===true&&user.email.trim().toLowerCase()===config.email.trim().toLowerCase());
}
