import type { StorePlatform } from "../../contracts/index";
import { el } from "../primitives/dom";

const WEB_URL = (import.meta.env.WXT_WEB_URL || "https://daam.odtechlab.com").replace(/\/$/, "");

export interface ReportContext {
	platform: StorePlatform;
	productId: string | null;
	pageUrl: string;
	errorCode: string;
	selectorVersion: string;
}

function getExtensionVersion(): string {
	try {
		return browser.runtime.getManifest().version;
	} catch {
		return "";
	}
}

function extractHostname(rawUrl: string): string {
	try {
		return new URL(rawUrl).hostname;
	} catch {
		return "";
	}
}

export function buildReportUrl(context: ReportContext, source = "extension"): string {
	const params = new URLSearchParams();
	if (context.pageUrl) {
		params.set("url", context.pageUrl);
	}
	params.set("status", "supported");
	const hostname = extractHostname(context.pageUrl);
	if (hostname) {
		params.set("hostname", hostname);
	}
	if (context.platform) {
		params.set("platform", context.platform);
	}
	if (context.productId) {
		params.set("productId", context.productId);
	}
	if (context.errorCode) {
		params.set("errorCode", context.errorCode);
	}
	params.set("source", source);
	const version = getExtensionVersion();
	if (version) {
		params.set("v", version);
	}
	return `${WEB_URL}/report?${params.toString()}`;
}

export function createReportButton(
	context: ReportContext,
	options?: { label?: string; source?: string },
): HTMLAnchorElement {
	return el("a", {
		className: "daam-report",
		href: buildReportUrl(context, options?.source ?? "extension"),
		target: "_blank",
		rel: "noopener noreferrer",
		textContent: options?.label ?? "Report Issue",
	});
}
