import type {ReactNode} from "react";
import {Link} from "@tanstack/react-router";
import {LegalLinks} from "@/components/layout/legal-links";
export function LegalPage({title,intro,sections,children}:{title:string;intro:string;sections:{heading:string;text:string}[];children?:ReactNode}){
 return <div className="min-h-screen bg-background text-foreground"><main className="mx-auto max-w-3xl px-5 py-10"><nav className="mb-8 flex justify-between text-sm"><Link to="/explore" className="font-bold text-primary">DeepSocial</Link><Link to="/help">Help Center</Link></nav><h1 className="text-3xl font-bold">{title}</h1><p className="mt-3 leading-relaxed text-muted-foreground">{intro}</p>{sections.map(s=><section key={s.heading} className="mt-8"><h2 className="text-xl font-semibold">{s.heading}</h2><p className="mt-2 whitespace-pre-line leading-relaxed text-muted-foreground">{s.text}</p></section>)}{children&&<div className="mt-8">{children}</div>}<div className="mt-8 flex flex-wrap gap-4 text-primary"><Link to="/auth">Sign in or create account</Link><Link to="/settings/profile">Account settings</Link><Link to="/contact">Contact</Link></div></main><LegalLinks/></div>;
}
