# Marketplace Onboarding Checklist

Follow this 5-step checklist to add a new marketplace to Daam without touching `BatchHarvester` or other store adapters.

## 1. Add Site Rules to Configs
- Add the new platform key (matching `StorePlatformSchema` in `src/contracts/src/platform.ts`) and a site config JSON under `src/site-configs/sites/<site>.json`.
- Register the site in `src/site-configs/src/index.ts` and rebuild the registry with `the site-configs registry build`.
- Update `apps/extension/src/config/selectors.json` and `apps/extension/src/config/exclusions.json` (bumping `"version"`) if shared fallback selectors or exclusion paths are needed.

## 2. Implement `PlatformAdapter`
- Create `apps/extension/src/adapters/<site>.ts` implementing `PlatformAdapter` from `src/harvesting/platformAdapter.ts`.
- Keep all DOM, JSON-LD, or `ExecutionWorld.MAIN` state extraction isolated inside `src/extractors/<site>.ts` and `src/adapters/<site>.ts`.
- For hyperlocal quick-commerce platforms (e.g. Blinkit), implement `getLocationKey(doc)` returning a coarse city/pincode bucket (e.g. `"in-400703"` or `"mumbai"`), never a street address.

## 3. Register in the Unified Extension Runtime
- Register `<Site>Adapter` in `apps/extension/src/harvesting/marketplaceRuntime.ts` (which powers the unified `apps/extension/entrypoints/marketplace.content.ts` entrypoint—do not create per-site `entrypoints/<site>.content.ts` files). Note that runtime activation is gated behind `daam_terms_consent` (emitting `daam:consent-ready` for `main-world-tap`) and remote `SiteRegistry` flags (`enabled`, `minExtensionVersion`, `deprecated`).
- If the site requires `ExecutionWorld.MAIN` hydration or `fetch`/XHR interception, add its tap config in `apps/extension/src/bridge/tapConfigs.ts` (used by `apps/extension/entrypoints/main-world-tap.content.ts`).
- Do not add the domain to production `host_permissions` in `apps/extension/wxt.config.ts` until step 5 passes.

## 4. Add Offline Fixtures & Audit URLs
- Add 2–3 sanitized HTML fixtures under `apps/extension/tests/fixtures/<site>/` covering PDP, search/listing cards, and deals/carousels.
- Add unit tests in `apps/extension/tests/<site>.test.ts` verifying `classifyPage`, `extractPdp`, `extractSearchCard`, and `domPruner` PII stripping.
- Add representative audit URLs to `scripts/audit-selectors.ts`.

## 5. Enable After >=80% Coverage
- Run `pnpm compile`, `pnpm test`, and `pnpm build` in CI.
- Enable the site in production only after hitting >=80% extraction coverage across PDP and listing fixtures with zero PII leaks.
