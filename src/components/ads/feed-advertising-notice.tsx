import {useAdConsent,setAdConsent} from "@/lib/ad-consent";
import {Link} from "@tanstack/react-router";
import {Button} from "@/components/ui/button";
export function FeedAdvertisingNotice(){
 const consent=useAdConsent();
 if(consent!=="unset")return null;
 return <section aria-label="Advertising choices" className="border-b border-border bg-muted/20 p-4"><h2 className="font-semibold">Advertising preferences</h2><p className="mt-1 text-sm text-muted-foreground">Allow OnClickA advertising or continue without ads. Your choice does not affect core features. <Link to="/cookies" className="text-primary underline">Cookie policy</Link>.</p><div className="mt-3 flex flex-wrap gap-2"><Button variant="outline" onClick={()=>setAdConsent("accepted")}>Accept advertising</Button><Button variant="outline" onClick={()=>setAdConsent("declined")}>Decline advertising</Button></div></section>;
}
