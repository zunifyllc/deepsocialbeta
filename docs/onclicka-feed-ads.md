# OnClickA feed banner configuration

Use OnClickA's official publisher iframe URLs for the site's approved banner spots. No Adsterra tags are used by this integration.

Set these Vercel environment variables (production; preview only when explicitly testing publisher-approved traffic):
- VITE_ONCLICKA_SMALL_BANNER_URL — HTTPS iframe URL for 320×50.
- VITE_ONCLICKA_RECTANGLE_URL — HTTPS iframe URL for 300×250.

Redeploy after adding variables because Vite embeds public configuration during build. Do not put publisher account passwords, access keys or unrelated scripts in these variables. The variables are intentionally public ad URLs.

Home (For You and Following) and Explore (including hashtag filters) count visible posts, not advertisements. A small banner follows posts 5, 10, 15, 20, etc.; a rectangle also follows posts 10, 20, 30, etc. Both render when intervals coincide. Empty/unconfigured slots do not render. Ads are sandboxed iframes with native lazy loading, clear labels and no forced top-level redirects. No ads are added to auth, messages, settings or admin. Feed limits remain unchanged; positions apply to the posts currently loaded.

Do not click live ads to test. Verify iframe requests, size, placement and fill in the approved publisher account. Confirm iframe compatibility with OnClickA; use the supplied embed method if it differs. Live fill is controlled by OnClickA and can be affected by consent requirements, ad blockers and inventory.
