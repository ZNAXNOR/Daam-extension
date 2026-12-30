import { isPrivatePath } from "../bridge/privacyGuard";

/**
 * Normalizes a candidate product URL to a canonical `http:`/`https:` URL without
 * tracking query parameters or hash fragments, rejecting private/excluded paths.
 * Preserves `?pid=` only for Flipkart URLs that lack a `/p/itm` path slug.
 */
export function sanitizeCanonicalProductUrl(
	rawUrl: string | null | undefined,
	baseOrigin?: string,
): string | null {
	if (!rawUrl) return null;
	const trimmed = rawUrl.trim();
	if (!trimmed) return null;

	try {
		const parsed = baseOrigin ? new URL(trimmed, baseOrigin) : new URL(trimmed);
		if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
			return null;
		}
		if (isPrivatePath(parsed.pathname) || isPrivatePath(parsed.href)) {
			return null;
		}

		const isFlipkartHost = /(^|\.)flipkart\.com$/i.test(parsed.hostname);
		const pid = parsed.searchParams.get("pid")?.trim();
		if (
			isFlipkartHost &&
			pid &&
			(parsed.pathname === "/product/p/itme" || !/\/p\/itm/i.test(parsed.pathname))
		) {
			return `${parsed.origin}${parsed.pathname}?pid=${encodeURIComponent(pid)}`;
		}

		return `${parsed.origin}${parsed.pathname}`;
	} catch {
		return null;
	}
}

/**
 * Extracts and sanitizes the canonical product URL from a listing/carousel card's anchor.
 */
export function extractCardProductUrl(
	card: Element,
	baseOrigin?: string,
): string | undefined {
	const resolvedOrigin =
		baseOrigin ??
		(typeof window !== "undefined" ? window.location.origin : undefined);

	const candidates: Element[] = [];
	if (card.matches("a[href]")) {
		candidates.push(card);
	}
	for (const anchor of card.querySelectorAll("a[href]")) {
		candidates.push(anchor);
	}

	for (const anchor of candidates) {
		const href = anchor.getAttribute("href");
		if (!href || href.startsWith("#")) {
			continue;
		}
		const sanitized = sanitizeCanonicalProductUrl(href, resolvedOrigin);
		if (sanitized) {
			return sanitized;
		}
	}

	return undefined;
}
