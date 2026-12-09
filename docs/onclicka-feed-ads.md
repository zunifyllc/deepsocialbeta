# OnClickA feed banners
Main script https://js.onclckmn.com/static/onclicka.js with data-admpid 475305.
300x100 spot 6156466 every 5 posts. Provisionally 300x250 spot 6156465 every 10 posts; actual configured size still needs publisher confirmation. Both at common multiples. Home and Explore only. The existing isolated iframe integration loads live only on the canonical domain. No preview impressions; no forced redirects. Confirm actual fill and script compatibility with publisher.

Desktop right-sidebar rectangle above trends uses the same provisional 6156465 spot (300×250). Confirm OnClickA permits reuse across placements or supply a dedicated sidebar spot; no fill is guaranteed. The slot is mounted only at viewport widths >=1280, canonical production origin, enabled rectangle ads and accepted ad consent. Existing feed cadence and sandbox isolation are unchanged.


Troubleshooting update: show equally prominent accept/decline buttons above the page content when no advertising preference is recorded. Load real static HTML documents rather than srcdoc, with the supplied script in the head and the banner slot in the body before initialization. The desktop sidebar is available from 1024px. Keep the opaque-origin iframe sandbox, no forced navigation, no ad-blocker bypass. OnClickA may require its own supported iframe URL if the isolated document is incompatible; publisher fill and permission to reuse a spot are not verified.


Operator-requested default banner display: no mandatory advertising prompt. Both placements load on eligible production pages unless the visitor has explicitly disabled advertising. Existing disabled choices, administrative settings, sandbox isolation and no-preview rules remain in force. Operator reports consulting OnClickA; no independently verified cookieless mode or actual network fill is claimed.


Loader correction: use a production-only framed HTML response at `/api/public/ads/300x100` or `/api/public/ads/300x250`. The provider script is a parser-inserted deferred script in the head, so its initialization executes before DOMContentLoaded and the container already exists. The response is sandboxed and frame-ancestor restricted, without same-origin privilege. Existing preferences remain in force. Actual network fill is not asserted by unit tests; a publisher-approved iframe URL may still be required if the provider does not support opaque-origin frames.
