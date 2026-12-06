# Final launch review and restricted erasure

## Operator erasure
The app accepts requests and administrator review. A separate offline worker supports eligible reviewed requests only. It defaults to a read-only dry run. It refuses administrators, missing/revoked reviews, legacy identity, any external media, shared threads/conversations and shared engagement requiring counter reconciliation. Complex cases still require a reviewed manual cleanup. Do not claim all accounts can be erased automatically.

Install docs/migrations/account-erasure.sql in the target database before deploying the session lock. No data is deleted by migration. A prepared job blocks future app authentication and profile recreation. Review the request and verify the person's identity and retention requirements before executing. Keep provider credentials out of the app and source; use an appropriately scoped operator credential. Use Node 24 with existing dependencies:

    node scripts/account-erasure.mjs --user-id=<uuid>

Provide ERASURE_DATABASE_URL and ERASURE_AUTH_DATABASE_URL for the same branch (deepsocial and neondb). Dry run displays blocker/identity booleans only. Execution requires ERASURE_EXECUTION_ENABLED=true, ERASURE_NEON_API_KEY, ERASURE_NEON_PROJECT_ID, ERASURE_NEON_BRANCH_ID, --execute, and --confirm=ERASE:<same uuid>. Do not run on real users until validated in an isolated fixture environment and operator authorizes that exact request. Verify branch endpoint association via the official management API. The worker records a prepared job, uses the branch-scoped Neon Auth user deletion endpoint, checks identity/credential/session absence, then runs transactional profile cleanup. It must not treat an API error as proof of deletion. If interrupted, a prepared job remains blocked and is inspected/resumed by an authorized operator. Backups, legacy storage, safety records and complex shared-data cases still require documented reconciliation. Do not remove the tombstone without a separate reviewed retention plan.

Neon reference: https://neon.com/docs/auth/guides/manage-auth-api
## Legal review
Applicable jurisdiction and operator legal name/address, minimum age, target regions, lawful bases, privacy rights and complaint contact, retention/backup periods, vendor data agreements and international transfers remain to be verified by the operator. If GDPR applies, Articles 12, 13 and 17 require rights handling, appropriate disclosures and erasure where applicable; ordinarily respond to rights requests within a month. Advertising opt-in must be informed and voluntary, reject equally available and withdrawal easy. Review actual OnClickA cookies, provider disclosures and consent signals, not merely the presence of a button. 
References: https://eur-lex.europa.eu/eli/reg/2016/679 ; https://www.edpb.europa.eu/sme/be-compliant/process-personal-data-lawfully_en .
## QA
Never click live ads or use customer passwords in CI. A mocked browser test verifies the small-slot placement, no requests before consent, withdrawal, and actual DOM dimensions without generating publisher traffic. Real fill and large-slot validation need publisher-approved traffic and 10 published posts. Signed-in multi-user tests require authorized protected preview access and isolated QA accounts; do not disable Vercel deployment protection.
