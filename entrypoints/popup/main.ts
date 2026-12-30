import { Moon, Sun, createElement, type IconNode } from "lucide";
import van from "vanjs-core";
import {
	hasAcceptedTerms,
	saveTermsAcceptance,
} from "../../src/config/consent";
import type { PageDiagnostic } from "../../src/diagnostics";
import { isPageDiagnostic } from "../../src/diagnostics";
import {
	readExtensionTheme,
	watchExtensionTheme,
	writeExtensionTheme,
	type DaamTheme,
} from "../../src/ui/primitives/theme";
import "./style.css";

const SELECTOR_DEBUG_KEY = "daam_selector_debug_enabled";
const WEB_URL = (import.meta.env.WXT_WEB_URL || "https://daam.odtechlab.com").replace(/\/$/, "");
const WEB_ORIGIN = (() => {
	try {
		return new URL(WEB_URL).origin;
	} catch {
		return WEB_URL;
	}
})();

const app = document.querySelector<HTMLDivElement>("#app");
if (!app) {
	throw new Error("Popup root not found.");
}

const theme = van.state<DaamTheme>("light");
const termsAccepted = van.state<boolean | null>(null);
const consentSaving = van.state(false);
const diagnostic = van.state<PageDiagnostic | null>(null);
const inspecting = van.state(true);
const selectorDebugEnabled = van.state(false);
const { main, header, section, div, span, button, a, label, input, h1, p } = van.tags;
let disposed = false;

const disposePopup = (): void => {
	disposed = true;
};

window.addEventListener("pagehide", disposePopup);
window.addEventListener("unload", disposePopup);

function icon(node: IconNode, className = ""): SVGElement {
	const svg = createElement(node, {
		width: 16,
		height: 16,
		stroke: "currentColor",
		"stroke-width": 1.85,
	});
	svg.setAttribute("aria-hidden", "true");
	if (className) {
		svg.setAttribute("class", className);
	}
	return svg;
}

function applyDocumentTheme(next: DaamTheme): void {
	theme.val = next;
	document.documentElement.dataset.theme = next;
}

function getSiteSupport(diag: PageDiagnostic | null): {
	status: "checking" | "supported" | "unsupported";
	title: string;
	domain: string;
} {
	if (!diag && inspecting.val) {
		return {
			status: "checking",
			title: "Checking site…",
			domain: "Active tab",
		};
	}

	const hostname = diag?.hostname?.trim() || "";
	const isSupported =
		Boolean(diag) &&
		diag?.state !== "other_domain" &&
		diag?.state !== "excluded" &&
		(Boolean(diag?.platform) ||
			diag?.state === "product_ok" ||
			diag?.state === "search" ||
			diag?.state === "product_failed");

	if (isSupported) {
		return {
			status: "supported",
			title: "Site Supported",
			domain: hostname || "Supported store",
		};
	}

	return {
		status: "unsupported",
		title: "Site Not Supported",
		domain: hostname || "Browser page",
	};
}

function getManifestVersion(): string {
	try {
		return browser.runtime.getManifest().version;
	} catch {
		return "";
	}
}

const siteSupport = van.derive(() => getSiteSupport(diagnostic.val));

const reportHref = van.derive(() => {
	const diag = diagnostic.val;
	const support = siteSupport.val;
	const params = new URLSearchParams();
	if (diag?.url) {
		params.set("url", diag.url);
	}
	params.set("status", support.status === "supported" ? "supported" : "unsupported");
	if (diag?.hostname) {
		params.set("hostname", diag.hostname);
	}
	if (diag?.platform) {
		params.set("platform", diag.platform);
	}
	params.set("source", "extension");
	const version = getManifestVersion();
	if (version) {
		params.set("v", version);
	}
	return `${WEB_URL}/report?${params.toString()}`;
});

async function openOrFocusDaam(): Promise<void> {
	try {
		const tabs = await browser.tabs.query({ url: `${WEB_ORIGIN}/*` });
		const existing = tabs.find((tab) => typeof tab.id === "number");
		if (existing && typeof existing.id === "number") {
			await browser.tabs.update(existing.id, { active: true });
			if (typeof existing.windowId === "number") {
				await browser.windows.update(existing.windowId, { focused: true });
			}
			window.close();
			return;
		}
		await browser.tabs.create({ url: WEB_URL });
		window.close();
	} catch {
		await browser.tabs.create({ url: WEB_URL }).catch(() => {});
	}
}

async function openExternalTab(url: string): Promise<void> {
	try {
		await browser.tabs.create({ url });
		window.close();
	} catch {
		// Allow default anchor navigation fallback if tabs.create fails.
	}
}

async function inspectActiveTab(): Promise<void> {
	if (disposed) {
		return;
	}
	inspecting.val = true;
	try {
		const result: unknown = await browser.runtime.sendMessage({
			type: "INSPECT_ACTIVE_TAB",
		});
		if (disposed) {
			return;
		}
		diagnostic.val = isPageDiagnostic(result) ? result : null;
	} catch {
		if (!disposed) {
			diagnostic.val = null;
		}
	} finally {
		if (!disposed) {
			inspecting.val = false;
		}
	}
}

async function toggleTheme(): Promise<void> {
	const next: DaamTheme = theme.val === "dark" ? "light" : "dark";
	applyDocumentTheme(next);
	try {
		await browser.storage.local.set({ daam_theme: next });
	} catch {
		await writeExtensionTheme(next);
	}
}

const selectorDebugControl = import.meta.env.DEV
	? label(
			{ class: "selector-debug-control subtle-glass" },
			input({
				type: "checkbox",
				checked: selectorDebugEnabled,
				onchange: (event: Event) => {
					const checked = (event.currentTarget as HTMLInputElement).checked;
					selectorDebugEnabled.val = checked;
					void browser.storage.local.set({ [SELECTOR_DEBUG_KEY]: checked });
				},
			}),
			span("Show selector outlines"),
		)
	: null;

async function acceptTermsAndEnable(): Promise<void> {
	if (consentSaving.val) {
		return;
	}
	consentSaving.val = true;
	try {
		await saveTermsAcceptance();
		termsAccepted.val = true;
		void browser.runtime.sendMessage({ type: "DAAM_CONSENT_ACCEPTED" }).catch(() => undefined);
		void inspectActiveTab();
	} finally {
		consentSaving.val = false;
	}
}

const consentOverlay = () =>
	main(
		{ class: "popup consent-screen", "aria-label": "Daam onboarding consent" },
		div(
			{ class: "consent-header" },
			span({ class: "daam-logo consent-logo" }, "Daam"),
			h1({ class: "consent-title" }, "Welcome to Daam"),
			p(
				{ class: "consent-summary" },
				"Daam reads public catalog prices on supported stores to verify discounts. It never reads auth headers, login cookies, passwords, payment/UPI inputs, or checkout pages.",
			),
		),
		div(
			{ class: "consent-footer" },
			button(
				{
					type: "button",
					class: "consent-accept-btn",
					disabled: () => consentSaving.val,
					onclick: () => void acceptTermsAndEnable(),
				},
				() => (consentSaving.val ? "Enabling…" : "Accept & Enable Daam"),
			),
			p(
				{ class: "consent-legal" },
				"By continuing, you confirm you are 18+ and agree to our ",
				a(
					{
						class: "consent-link",
						href: `${WEB_URL}/terms`,
						target: "_blank",
						rel: "noopener",
					},
					"Terms",
				),
				", ",
				a(
					{
						class: "consent-link",
						href: `${WEB_URL}/legal/acceptable-use`,
						target: "_blank",
						rel: "noopener",
					},
					"Acceptable Use Policy",
				),
				", and ",
				a(
					{
						class: "consent-link",
						href: `${WEB_URL}/privacy`,
						target: "_blank",
						rel: "noopener",
					},
					"Privacy Policy",
				),
				".",
			),
		),
	);

const mainPopup = () =>
	main(
		{ class: "popup liquid-glass-strong", "aria-label": "Daam extension popup" },
		header(
			{ class: "popup-topbar" },
			button(
				{
					type: "button",
					class: "daam-brand-lockup",
					title: "Open Daam",
					onclick: () => void openOrFocusDaam(),
				},
				span({ class: "daam-logo" }, "Daam"),
				span({ class: "daam-tagline" }, "Your shopping engine"),
			),
			button(
				{
					type: "button",
					class: "btn-light-pill theme-toggle-btn",
					title: () =>
						theme.val === "dark" ? "Switch to light mode" : "Switch to dark mode",
					"aria-label": () =>
						theme.val === "dark" ? "Switch to light mode" : "Switch to dark mode",
					onclick: () => void toggleTheme(),
				},
				() => icon(theme.val === "dark" ? Sun : Moon),
			),
		),
		section(
			{
				class: "status-box subtle-glass",
				"data-status": () => siteSupport.val.status,
				"aria-live": "polite",
			},
			span({ class: "status-dot-wrap", "aria-hidden": "true" }, span({ class: "status-dot" })),
			div(
				{ class: "status-copy" },
				span({ class: "status-title" }, () => siteSupport.val.title),
				span({ class: "status-domain" }, () => siteSupport.val.domain),
			),
		),
		div(
			{ class: "popup-actions" },
			button(
				{
					type: "button",
					class: "btn-dark-pill action-primary",
					onclick: () => void openOrFocusDaam(),
				},
				span("Open Daam"),
			),
			a(
				{
					class: "btn-light-pill action-secondary",
					href: reportHref,
					target: "_blank",
					rel: "noopener noreferrer",
					onclick: (event: MouseEvent) => {
						event.preventDefault();
						void openExternalTab(reportHref.val);
					},
				},
				span("Report Error"),
			),
		),
		selectorDebugControl,
	);

van.add(app, () => {
	if (termsAccepted.val === null) {
		return div({ class: "popup consent-screen" });
	}
	return termsAccepted.val ? mainPopup() : consentOverlay();
});

async function hydrateStorage(): Promise<void> {
	const [savedTheme, accepted] = await Promise.all([
		readExtensionTheme(),
		hasAcceptedTerms(),
	]);
	if (!disposed) {
		applyDocumentTheme(savedTheme ?? "light");
		termsAccepted.val = accepted;
	}
	if (import.meta.env.DEV) {
		try {
			const stored = await browser.storage.local.get(SELECTOR_DEBUG_KEY);
			if (!disposed) {
				selectorDebugEnabled.val = stored[SELECTOR_DEBUG_KEY] === true;
			}
		} catch {
			// Ignore storage read errors in dev mode.
		}
	}
	if (accepted && !disposed) {
		void inspectActiveTab();
	}
}

const stopWatchingTheme = watchExtensionTheme((next) => {
	if (!disposed) {
		applyDocumentTheme(next);
	}
});

window.addEventListener("pagehide", stopWatchingTheme);

void hydrateStorage();
