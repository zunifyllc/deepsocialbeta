import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/layout/legal-page";
import { SITE_URL } from "@/lib/site";

const HELP_SECTIONS = [
  {
    heading: "Getting started",
    text: "Sign up or sign in with your email. To find someone, open Explore and choose Find people, then search their public name or @username. Click Followers or Following on a profile to see its list if the owner allows it. Hide either of your own lists in Settings > Privacy.",
  },
  {
    heading: "Posting and media",
    text: "Create text posts, attach up to four supported images or one MP4/WebM video up to 20 MB, and use scheduling when available.",
  },
  {
    heading: "Notifications and messages",
    text: "Open Notifications to see interactions and mentions. Use the + button in Messages to find an account. Mutual followers can chat directly; others receive a single message request and must accept before more messages can be sent. A blocked account cannot send you messages through supported flows.",
  },
  {
    heading: "Account and safety",
    text: "Use Forgot password on the sign-in page, edit your profile in Settings, and report unwanted posts. To request account deletion, open profile settings and confirm the request.",
  },
];

const HELP_TITLE = "Help Center & FAQ — Account, Posting & Safety | DeepSocial";
const HELP_DESC =
  "Find answers to common DeepSocial questions about signing up, posting images and videos up to 20 MB, direct messages, privacy controls, and account safety.";

export const Route = createFileRoute("/help")({
  staticData: { sitemap: true },
  head: () => {
    const url = `${SITE_URL}/help`;
    const jsonLd = JSON.stringify([
      {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: HELP_SECTIONS.map((s) => ({
          "@type": "Question",
          name: `DeepSocial ${s.heading}`,
          acceptedAnswer: { "@type": "Answer", text: s.text },
        })),
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "DeepSocial", item: `${SITE_URL}/explore` },
          { "@type": "ListItem", position: 2, name: "Help Center", item: url },
        ],
      },
    ]).replace(/</g, "\\u003c");
    return {
      meta: [
        { title: HELP_TITLE },
        { name: "description", content: HELP_DESC },
        { name: "keywords", content: "deepsocial help center, deepsocial faq, social media posting video upload, direct messages privacy, account deletion" },
        { name: "robots", content: "index, follow" },
        { property: "og:type", content: "website" },
        { property: "og:url", content: url },
        { property: "og:title", content: HELP_TITLE },
        { property: "og:description", content: HELP_DESC },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: HELP_TITLE },
        { name: "twitter:description", content: HELP_DESC },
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
      title="Help Center"
      intro="Find answers to common DeepSocial questions."
      sections={HELP_SECTIONS}
    />
  );
}
