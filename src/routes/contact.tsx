import { SupportTickets } from "@/components/support/support-tickets";
import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/layout/legal-page";
import { SITE_URL } from "@/lib/site";

const CONTACT_TITLE = "Contact DeepSocial Support — Account Help & Reports | Zunify LLC";
const CONTACT_DESC =
  "Get help with your DeepSocial account, submit a support ticket, report content, or contact Zunify LLC for privacy inquiries.";

export const Route = createFileRoute("/contact")({
  staticData: { sitemap: true },
  head: () => {
    const url = `${SITE_URL}/contact`;
    const jsonLd = JSON.stringify([
      {
        "@context": "https://schema.org",
        "@type": "ContactPage",
        name: CONTACT_TITLE,
        description: CONTACT_DESC,
        url,
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "DeepSocial", item: `${SITE_URL}/explore` },
          { "@type": "ListItem", position: 2, name: "Contact", item: url },
        ],
      },
    ]).replace(/</g, "\\u003c");
    return {
      meta: [
        { title: CONTACT_TITLE },
        { name: "description", content: CONTACT_DESC },
        { name: "keywords", content: "contact deepsocial, deepsocial support ticket, report post deepsocial, zunify llc support" },
        { name: "robots", content: "index, follow" },
        { property: "og:type", content: "website" },
        { property: "og:url", content: url },
        { property: "og:title", content: CONTACT_TITLE },
        { property: "og:description", content: CONTACT_DESC },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: CONTACT_TITLE },
        { name: "twitter:description", content: CONTACT_DESC },
      ],
      links: [{ rel: "canonical", href: url }],
      scripts: [{ type: "application/ld+json", children: jsonLd }],
    };
  },
  component: Page,
});

function Page() {
  return (
    <LegalPage
      title="Contact"
      intro="Get help with your DeepSocial account, content reports or privacy questions."
      sections={[
        { heading: "Account support", text: "Use the password reset form if you cannot sign in. For a post report, use the menu on that post." },
        { heading: "Privacy and account deletion", text: "Signed-in users can submit and track an account deletion request in profile settings." },
        { heading: "Other inquiries", text: "The project operator can be contacted at zunifytechllc@gmail.com. Do not send passwords, verification codes or other secrets in support emails." },
      ]}
    >
      <SupportTickets />
    </LegalPage>
  );
}
