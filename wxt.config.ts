import { defineConfig } from "wxt";
import tailwindcss from "@tailwindcss/vite";
import { randomBytes } from "node:crypto";
import path from "node:path";
import fs from "node:fs";
import { snapshotMiddleware } from "./src/dev/snapshotMiddleware";

const AMAZON_DOMAINS = ["https://*.amazon.in/*"];

const envDir = __dirname;

function readEnvValue(envPath: string, key: string): string | undefined {
	if (!fs.existsSync(envPath)) {
		return undefined;
	}
	const env = fs.readFileSync(envPath, "utf8");
	const match = env.match(new RegExp(`^${key}=(.*)$`, "m"));
	return match?.[1]?.trim().replace(/^['"]|['"]$/g, "");
}

function resolveEnvValue(key: string): string | undefined {
	const fromProcess = process.env[key]?.trim();
	if (fromProcess) return fromProcess;
	return (
		readEnvValue(path.join(envDir, ".env"), key) ??
		readEnvValue(path.join(__dirname, ".env"), key)
	);
}

const hasProcessApiUrl = Boolean(process.env.WXT_API_URL?.trim());
const hasProcessWebUrl = Boolean(process.env.WXT_WEB_URL?.trim());
const PROD_DEFAULT_URL = "https://daam.odtechlab.com";
const DEV_DEFAULT_URL = "http://localhost:3002";
const isLocalOrigin = (origin: string) =>
	origin.startsWith("http://localhost") || origin.startsWith("http://127.0.0.1");

function resolveRuntimeOrigins(mode?: string, command?: string) {
	const isProdEnv = mode === "production" || process.env.NODE_ENV === "production";
	const rawApiUrl = (resolveEnvValue("WXT_API_URL") ?? DEV_DEFAULT_URL).replace(/\/$/, "");
	// Honor an explicit WXT_API_URL/WXT_WEB_URL passed for local testing builds;
	// only rewrite the implicit localhost default to production when unset.
	const apiUrl =
		!hasProcessApiUrl && isProdEnv && isLocalOrigin(new URL(rawApiUrl).origin)
			? PROD_DEFAULT_URL
			: rawApiUrl;
	const apiOrigin = new URL(apiUrl).origin;

	const rawWebUrl = (resolveEnvValue("WXT_WEB_URL") ?? apiUrl).replace(/\/$/, "");
	const webUrl =
		!hasProcessWebUrl &&
		!hasProcessApiUrl &&
		isProdEnv &&
		isLocalOrigin(new URL(rawWebUrl).origin)
			? PROD_DEFAULT_URL
			: rawWebUrl;
	const webOrigin = new URL(webUrl).origin;

	const rawSelectorsUrl =
		(hasProcessApiUrl
			? process.env.WXT_SELECTORS_URL?.trim()
			: resolveEnvValue("WXT_SELECTORS_URL")) ?? `${apiUrl}/api/v1/config/selectors`;
	const selectorsUrl =
		!hasProcessApiUrl && isProdEnv && isLocalOrigin(new URL(rawSelectorsUrl).origin)
			? `${apiUrl}/api/v1/config/selectors`
			: rawSelectorsUrl;

	const rawExclusionsUrl =
		(hasProcessApiUrl
			? process.env.WXT_EXCLUSIONS_URL?.trim()
			: resolveEnvValue("WXT_EXCLUSIONS_URL")) ?? `${apiUrl}/api/v1/config/exclusions`;
	const exclusionsUrl =
		!hasProcessApiUrl && isProdEnv && isLocalOrigin(new URL(rawExclusionsUrl).origin)
			? `${apiUrl}/api/v1/config/exclusions`
			: rawExclusionsUrl;

	const selectorsOrigin = new URL(selectorsUrl).origin;
	const exclusionsOrigin = new URL(exclusionsUrl).origin;
	const extraConfigOrigins = Array.from(
		new Set([selectorsOrigin, exclusionsOrigin]),
	).filter((origin) => origin !== apiOrigin && origin !== webOrigin);

	// Keep localhost/127.0.0.1 enabled even on `wxt build` for local Chrome testing
	// unless explicitly stripped for store packaging with WXT_STRIP_LOCALHOST=true.
	const includeLocal = process.env.WXT_STRIP_LOCALHOST !== "true";

	return {
		isProdEnv,
		includeLocal,
		apiUrl,
		apiOrigin,
		webUrl,
		webOrigin,
		selectorsUrl,
		exclusionsUrl,
		extraConfigOrigins,
	};
}

const DEV_SNAPSHOT_PORT = 3000;
let devSessionToken: string | undefined;

// See https://wxt.dev/api/reference/wxt/interfaces/inlineconfig.html
export default defineConfig({
	dev: {
		server: {
			host: "127.0.0.1",
			port: DEV_SNAPSHOT_PORT,
			strictPort: true,
			origin: "http://127.0.0.1",
		},
	},
	manifest: (env) => {
		const { apiOrigin, webOrigin, extraConfigOrigins, includeLocal } = resolveRuntimeOrigins(
			env.mode,
			env.command,
		);
		return {
			name: "Daam — Price Intelligence",
			version_name: "0.1.0 Beta",
			description: "Crowdsourced price verification and fake-discount detector.",
			permissions: ["storage", "alarms", "tabs", "scripting"],
			host_permissions: [
				`${apiOrigin}/*`,
				...(webOrigin !== apiOrigin ? [`${webOrigin}/*`] : []),
				...extraConfigOrigins.map((origin) => `${origin}/*`),
				...AMAZON_DOMAINS,
				"*://business.amazon.in/*",
				"*://www.flipkart.com/*",
				"*://*.flipkart.com/*",
				"*://*.zeptonow.com/*",
				"*://*.zepto.com/*",
				"*://www.swiggy.com/*",
				"*://*.blinkit.com/*",
				"*://*.bigbasket.com/*",
				"*://*.1mg.com/*",
				"*://*.pharmeasy.in/*",
				"*://*.truemeds.in/*",
				"*://*.netmeds.com/*",
				...(includeLocal ? ["http://127.0.0.1/*", "http://localhost/*"] : []),
			],
		};
	},
	hooks: {
		"build:manifestGenerated": (wxt, manifest) => {
			if (!manifest.content_scripts) return;
			const { webOrigin, includeLocal } = resolveRuntimeOrigins(
				wxt.config.mode,
				wxt.config.command,
			);
			const webBridgeMatches = Array.from(
				new Set([
					"https://daam.odtechlab.com/*",
					"https://*.daam.odtechlab.com/*",
					"https://daam.shop/*",
					"https://*.daam.shop/*",
					`${webOrigin}/*`,
					...(includeLocal ? ["http://localhost/*", "http://127.0.0.1/*"] : []),
				]),
			);
			for (const script of manifest.content_scripts) {
				if (script.js?.some((file) => file.includes("web-bridge"))) {
					script.matches = webBridgeMatches;
				}
			}
		},
	},
	vite: (env) => {
		const { apiUrl, webUrl, selectorsUrl, exclusionsUrl } = resolveRuntimeOrigins(
			env.mode,
			env.command,
		);
		const isDevServer = env.command === "serve";
		const devSnapshotToken = isDevServer
			? (devSessionToken ??= randomBytes(32).toString("hex"))
			: undefined;
		const devSnapshotUrl = isDevServer
			? `http://127.0.0.1:${DEV_SNAPSHOT_PORT}`
			: undefined;
		return {
			envDir,
			envPrefix: ["WXT_"],
			define: {
				"import.meta.env.WXT_API_URL": JSON.stringify(apiUrl),
				"import.meta.env.WXT_WEB_URL": JSON.stringify(webUrl),
				"import.meta.env.WXT_SELECTORS_URL": JSON.stringify(selectorsUrl),
				"import.meta.env.WXT_EXCLUSIONS_URL": JSON.stringify(exclusionsUrl),
				...(isDevServer
					? {
							"import.meta.env.DAAM_DEV_SNAPSHOT_URL": JSON.stringify(devSnapshotUrl),
							"import.meta.env.DAAM_DEV_SNAPSHOT_TOKEN": JSON.stringify(devSnapshotToken),
						}
					: {}),
			},
			plugins: [
				tailwindcss(),
				...(isDevServer
					? [
							snapshotMiddleware({
								snapshotRoot: path.resolve(envDir, ".debug-snapshots"),
								token: devSnapshotToken ?? "",
							}),
						]
					: []),
			],
		};
	},
});
