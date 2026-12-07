import {SupportTickets} from "@/components/support/support-tickets";
import {createFileRoute} from "@tanstack/react-router";
import {LegalPage} from "@/components/layout/legal-page";
import {SITE_URL} from "@/lib/site";
export const Route=createFileRoute("/contact")({staticData:{sitemap:true},head:()=>({meta:[{title:"Contact / DeepSocial"},{name:"description",content:"Get help with your DeepSocial account, content reports or privacy questions."}],links:[{rel:"canonical",href: SITE_URL+"/contact"}]}),component:Page});
function Page(){return <LegalPage title="Contact" intro="Get help with your DeepSocial account, content reports or privacy questions." sections={[{"heading":"Account support","text":"Use the password reset form if you cannot sign in. For a post report, use the menu on that post."},{"heading":"Privacy and account deletion","text":"Signed-in users can submit and track an account deletion request in profile settings."},{"heading":"Other inquiries","text":"The project operator can be contacted at zunifytechllc@gmail.com. Do not send passwords, verification codes or other secrets in support emails."}]}><SupportTickets/></LegalPage>;}
