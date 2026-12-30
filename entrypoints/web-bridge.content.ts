import { StorePlatformSchema, type StorePlatform } from "../src/contracts/index";
import {
	normalizeDaamTheme,
	readExtensionTheme,
	watchExtensionTheme,
	writeExtensionTheme,
	type DaamTheme,
} from "../src/ui/primitives/theme";

const CAPABILITIES = ["store_post_controls", "theme_sync"] as const;
const BRIDGE_SENTINEL = "__daamWebBridgeLoaded";
const WEB_THEME_STORAGE_KEY = "daam-theme";

interface WebGetPostPrefsMessage {
	type: "DAAM_EXT_GET_POST_PREFS";
	source: "daam-web";
	requestId: string;
}

interface WebSetPostPrefsMessage {
	type: "DAAM_EXT_SET_POST_PREFS";
	source: "daam-web";
	requestId: string;
	disabledPlatforms: unknown;
	disabledChipPlatforms?: unknown;
}

interface WebGetThemeMessage {
	type: "DAAM_EXT_GET_THEME";
	source: "daam-web";
	requestId: string;
}

interface WebSetThemeMessage {
	type: "DAAM_EXT_SET_THEME";
	source: "daam-web";
	requestId: string;
	theme: unknown;
}

function isValidRequestId(value: unknown): value is string {
	return typeof value === "string" && value.trim().length > 0 && value.length <= 128;
}

function sanitizePlatforms(raw: unknown): StorePlatform[] {
	if (!Array.isArray(raw)) return [];
	const seen = new Set<StorePlatform>();
	for (const entry of raw) {
		const parsed = StorePlatformSchema.safeParse(entry);
		if (parsed.success) seen.add(parsed.data);
	}
	return Array.from(seen);
}

function readWebLocalTheme(): DaamTheme | null {
	try {
		return normalizeDaamTheme(window.localStorage.getItem(WEB_THEME_STORAGE_KEY));
	} catch {
		return null;
	}
}

function applyThemeToWebPage(theme: DaamTheme): void {
	try {
		if (document.documentElement) {
			document.documentElement.dataset.theme = theme;
		}
		window.localStorage.setItem(WEB_THEME_STORAGE_KEY, theme);
	} catch {
		// Ignore restricted storage contexts.
	}
	window.postMessage(
		{
			type: "DAAM_EXT_THEME_CHANGED",
			source: "daam-extension",
			theme,
		},
		window.location.origin,
	);
}

function emitReady(version: string): void {
	window.postMessage(
		{
			type: "DAAM_EXTENSION_READY",
			source: "daam-extension",
			version,
			capabilities: [...CAPABILITIES],
		},
		window.location.origin,
	);
}

export default defineContentScript({
	matches: [
		"http://localhost/*",
		"http://127.0.0.1/*",
		"https://daam.odtechlab.com/*",
		"https://*.daam.odtechlab.com/*",
		"https://daam.shop/*",
		"https://*.daam.shop/*",
	],
	runAt: "document_start",
	main() {
		const win = window as unknown as Record<string, unknown>;
		if (win[BRIDGE_SENTINEL] === true) {
			return;
		}
		win[BRIDGE_SENTINEL] = true;

		// 1. Synchronous handshake setup before any async storage/runtime calls so Next.js never misses us.
		const version = browser.runtime.getManifest().version;
		const stampExtensionDataset = (): void => {
			if (document.documentElement) {
				document.documentElement.dataset.daamExtension = "installed";
				document.documentElement.dataset.daamExtensionVersion = version;
			}
		};
		stampExtensionDataset();

		let lastSyncedTheme: DaamTheme | null = null;

		window.addEventListener("message", (event: MessageEvent) => {
			if (event.source !== window || event.origin !== window.location.origin) {
				return;
			}
			const data = event.data as Record<string, unknown> | null;
			if (!data || typeof data !== "object" || data.source !== "daam-web") {
				return;
			}

			if (data.type === "DAAM_EXTENSION_PING") {
				stampExtensionDataset();
				window.postMessage(
					{
						type: "DAAM_EXTENSION_PONG",
						source: "daam-extension",
						version,
						capabilities: [...CAPABILITIES],
					},
					window.location.origin,
				);
				return;
			}

			if (data.type === "DAAM_EXT_GET_THEME" && isValidRequestId(data.requestId)) {
				const msg = data as unknown as WebGetThemeMessage;
				void readExtensionTheme().then((extTheme) => {
					const resolved = extTheme ?? readWebLocalTheme() ?? "light";
					window.postMessage(
						{
							type: "DAAM_EXT_THEME_RESULT",
							source: "daam-extension",
							requestId: msg.requestId,
							ok: true,
							theme: resolved,
						},
						window.location.origin,
					);
				});
				return;
			}

			if (data.type === "DAAM_EXT_SET_THEME" && isValidRequestId(data.requestId)) {
				const msg = data as unknown as WebSetThemeMessage;
				const nextTheme = normalizeDaamTheme(msg.theme);
				if (!nextTheme) {
					window.postMessage(
						{
							type: "DAAM_EXT_THEME_RESULT",
							source: "daam-extension",
							requestId: msg.requestId,
							ok: false,
							theme: lastSyncedTheme ?? readWebLocalTheme() ?? "light",
						},
						window.location.origin,
					);
					return;
				}
				lastSyncedTheme = nextTheme;
				void writeExtensionTheme(nextTheme).then(() => {
					window.postMessage(
						{
							type: "DAAM_EXT_THEME_RESULT",
							source: "daam-extension",
							requestId: msg.requestId,
							ok: true,
							theme: nextTheme,
						},
						window.location.origin,
					);
				});
				return;
			}

			if (data.type === "DAAM_EXT_GET_POST_PREFS" && isValidRequestId(data.requestId)) {
				const msg = data as unknown as WebGetPostPrefsMessage;
				void browser.runtime
					.sendMessage({ type: "GET_POST_PREFS" })
					.then((res: unknown) => {
						const resObj = res as {
							disabledPlatforms?: unknown;
							disabledChipPlatforms?: unknown;
						} | null;
						const disabledPlatforms = sanitizePlatforms(resObj?.disabledPlatforms);
						const disabledChipPlatforms = sanitizePlatforms(
							resObj?.disabledChipPlatforms,
						);
						window.postMessage(
							{
								type: "DAAM_EXT_POST_PREFS_RESULT",
								source: "daam-extension",
								requestId: msg.requestId,
								ok: true,
								disabledPlatforms,
								disabledChipPlatforms,
							},
							window.location.origin,
						);
					})
					.catch(() => {
						window.postMessage(
							{
								type: "DAAM_EXT_POST_PREFS_RESULT",
								source: "daam-extension",
								requestId: msg.requestId,
								ok: false,
								disabledPlatforms: [],
								disabledChipPlatforms: [],
							},
							window.location.origin,
						);
					});
				return;
			}

			if (data.type === "DAAM_EXT_SET_POST_PREFS" && isValidRequestId(data.requestId)) {
				const msg = data as unknown as WebSetPostPrefsMessage;
				const sanitized = sanitizePlatforms(msg.disabledPlatforms);
				const sanitizedChips =
					msg.disabledChipPlatforms !== undefined
						? sanitizePlatforms(msg.disabledChipPlatforms)
						: undefined;
				void browser.runtime
					.sendMessage({
						type: "SET_POST_PREFS",
						disabledPlatforms: sanitized,
						...(sanitizedChips !== undefined
							? { disabledChipPlatforms: sanitizedChips }
							: {}),
					})
					.then((res: unknown) => {
						const resObj = res as {
							disabledPlatforms?: unknown;
							disabledChipPlatforms?: unknown;
						} | null;
						const disabledPlatforms = sanitizePlatforms(resObj?.disabledPlatforms);
						const disabledChipPlatforms = sanitizePlatforms(
							resObj?.disabledChipPlatforms,
						);
						window.postMessage(
							{
								type: "DAAM_EXT_POST_PREFS_RESULT",
								source: "daam-extension",
								requestId: msg.requestId,
								ok: true,
								disabledPlatforms,
								disabledChipPlatforms,
							},
							window.location.origin,
						);
					})
					.catch(() => {
						window.postMessage(
							{
								type: "DAAM_EXT_POST_PREFS_RESULT",
								source: "daam-extension",
								requestId: msg.requestId,
								ok: false,
								disabledPlatforms: [],
								disabledChipPlatforms: [],
							},
							window.location.origin,
						);
					});
			}
		});

		// Post READY immediately, on DOMContentLoaded, and again after 150ms for late hydration.
		emitReady(version);
		if (document.readyState === "loading") {
			document.addEventListener(
				"DOMContentLoaded",
				() => {
					stampExtensionDataset();
					emitReady(version);
				},
				{ once: true },
			);
		}
		window.setTimeout(() => {
			stampExtensionDataset();
			emitReady(version);
		}, 150);

		// 2. Direct browser.storage.local theme hydration & live two-way sync (no background hop).
		void readExtensionTheme().then((extTheme) => {
			if (extTheme) {
				lastSyncedTheme = extTheme;
				applyThemeToWebPage(extTheme);
				return;
			}
			const webTheme = readWebLocalTheme();
			if (webTheme) {
				lastSyncedTheme = webTheme;
				void writeExtensionTheme(webTheme);
			} else {
				lastSyncedTheme = "light";
				void writeExtensionTheme("light");
			}
		});

		watchExtensionTheme((nextTheme) => {
			if (nextTheme === lastSyncedTheme) {
				return;
			}
			lastSyncedTheme = nextTheme;
			applyThemeToWebPage(nextTheme);
		});

		window.addEventListener("storage", (event: StorageEvent) => {
			if (event.key !== WEB_THEME_STORAGE_KEY) {
				return;
			}
			const webTheme = normalizeDaamTheme(event.newValue);
			if (!webTheme || webTheme === lastSyncedTheme) {
				return;
			}
			lastSyncedTheme = webTheme;
			void writeExtensionTheme(webTheme);
		});
	},
});
