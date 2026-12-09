import {useAdConsent,setAdConsent} from "@/lib/ad-consent";
import {usePlatformSettings} from "@/hooks/use-platform-settings";
import {Button} from "@/components/ui/button";

export function AdvertisingConsentNotice(){
 const settings=usePlatformSettings();
 const consent=useAdConsent();
 if(!settings.ads_enabled||consent!=="unset")return null;
 return <section aria-label="Advertising preferences" className="border-b border-border bg-background px-4 py-3" data-testid="advertising-consent-notice">
   <h2 className="text-sm font-bold">Advertising preferences</h2>
   <p className="mt-1 text-xs text-muted-foreground">DeepSocial uses OnClickA advertising to support the service. Ads may use browser storage and receive network information. Your choice is optional; the service works either way. You can change it in the footer.</p>
   <div className="mt-2 flex flex-wrap gap-2">
     <Button size="sm" variant="outline" onClick={()=>setAdConsent("accepted")}>Accept advertising</Button>
     <Button size="sm" variant="outline" onClick={()=>setAdConsent("declined")}>Decline advertising</Button>
   </div>
 </section>;
}
