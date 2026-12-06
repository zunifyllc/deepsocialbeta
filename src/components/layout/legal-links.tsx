import {Link} from "@tanstack/react-router";
import {AdConsentControl} from "@/components/ads/ad-consent-control";
export function LegalLinks(){return <footer className="flex flex-wrap justify-center gap-x-4 gap-y-2 border-t border-border p-4 text-xs text-muted-foreground"><Link to="/terms">Terms</Link><Link to="/privacy">Privacy</Link><Link to="/community-guidelines">Community Guidelines</Link><Link to="/cookies">Cookies</Link><Link to="/help">Help Center</Link><Link to="/contact">Contact</Link><AdConsentControl/><span>© 2026 DeepSocial</span></footer>}
