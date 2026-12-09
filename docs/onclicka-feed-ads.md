# OnClickA banner integration (updated publisher)
Publisher ID 475661; 300x250 spot 6156644 in desktop sidebar and every 10 rendered posts; 300x100 spot 6156645 every 5 rendered posts. Both intervals coincide at multiples of ten. Existing admin settings and opt-outs remain effective.

Use the vendor's documented React banner loader (https://onclicka.com/help/publishers/banner-how-to-integrate-the-code), with data-onclicka-banner and the data-banner-id container, plus explicit onclickaMini readiness and goId initialization. This is intentionally the documented non-obfuscated banner-specific loader rather than the supplied general obfuscated rotating-domain bootstrap; it assumes the new publisher ID is also the banner ADCODE-ID. Verify that assumption with the publisher if needed.

Ad HTML remains isolated in production-only sandboxed frames at /api/public/ads/300x100 and /api/public/ads/300x250. Old static banner documents are retired. No automated ad impressions or clicks. Tests simulate the documented initialization, not network fill. Provider support for sandboxed HTML and actual ad fill remain unverified.
