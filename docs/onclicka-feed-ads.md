# OnClickA website banner integration
Publisher 475661. 300x250 spot 6156644 in desktop sidebar and after every 10 rendered posts; 300x100 spot 6156645 after every 5 posts. Admin settings and existing visitor opt-outs are preserved.

Website-specific provider instructions: https://onclicka.com/help/publishers/integrating-ad-codes-to-your-website . Use the documented standard website loader in the head with data-admpid and one data-nat spot per document. The previously used onclickaMini integration is for Telegram Mini Apps and has been removed. The supplied general obfuscated bootstrap is not used; the standard website loader is used instead. No ad blocking circumvention, automatic refresh, forced navigation or synthetic impressions.

The banner frame is isolated, canonical-production-only, and has a visible unavailable state on script failure or lack of content after 15 seconds; late content can remove that message. The content marker is diagnostic, not proof of a paid impression. Actual provider compatibility, fill and creative rendering need independent confirmation. Do not grant an untrusted ad script access to application cookies or user data.
