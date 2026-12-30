import type {
	ProductIntelligenceHistoryPoint,
	ProductVerdictTone,
	StorePlatform,
} from "../../contracts/index";
import { autoUpdate, computePosition, flip, offset, shift } from "@floating-ui/dom";
import { el } from "../primitives/dom";
import { DAAM_TOKENS } from "../primitives/tokens";
import { createReportButton } from "./ReportButton";
import type { ChipState } from "./Chip";

const CHART_W = 274;
const CHART_H = 112;
const RANGES = ["1M", "3M", "6M", "1Y"] as const;
type ChartRange = (typeof RANGES)[number];

const RANGE_DAYS: Record<ChartRange, number> = {
	"1M": 30,
	"3M": 90,
	"6M": 180,
	"1Y": 365,
};

const PLATFORM_LABELS: Partial<Record<StorePlatform, string>> = {
	amazon_in: "Amazon.in",
	amazon_now: "Amazon Now",
	amazon_com: "Amazon.com",
	amazon_uk: "Amazon.co.uk",
	amazon_de: "Amazon.de",
	amazon_ca: "Amazon.ca",
	amazon_jp: "Amazon.co.jp",
	amazon_au: "Amazon.com.au",
	flipkart: "Flipkart",
	flipkart_minutes: "Flipkart Minutes",
	zepto: "Zepto",
	instamart: "Instamart",
	blinkit: "Blinkit",
	bigbasket: "BigBasket",
	bbnow: "BBNow",
	snapdeal: "Snapdeal",
	tata_1mg: "Tata 1mg",
	tata_1mg_labs: "Tata 1mg Labs",
	pharmeasy: "PharmEasy",
	pharmeasy_labs: "PharmEasy Labs",
	truemeds: "Truemeds",
	truemeds_labs: "Truemeds Labs",
	netmeds: "Netmeds",
	orange_health: "Orange Health",
	walmart: "Walmart",
	target: "Target",
};

const TONE_COLOR_VAR: Record<ProductVerdictTone, string> = {
	positive: "var(--daam-positive)",
	neutral: "var(--daam-neutral)",
	warning: "var(--daam-warning)",
	negative: "var(--daam-negative)",
};

export interface CompareStoreOffer {
	productId: string;
	marketplace: string;
	title: string;
	price: number;
	mrp: number | null;
	deliveryEta: string | null;
	inStock: boolean;
	productUrl: string;
}

const POPOVER_STYLES = `
	${DAAM_TOKENS}
	.daam-popover {
		position: fixed;
		z-index: 2147483647;
		width: min(560px, calc(100vw - 24px));
		max-height: min(520px, calc(100vh - 24px));
		overflow: auto;
		padding: 16px;
		border-radius: var(--daam-radius);
		background: var(--daam-popover-surface);
		border: 1px solid var(--daam-border-strong);
		box-shadow: var(--daam-shadow-popover), var(--daam-specular);
		-webkit-backdrop-filter: blur(16px) saturate(135%);
		backdrop-filter: blur(16px) saturate(135%);
		color: var(--daam-fg);
		display: flex;
		flex-direction: column;
		gap: 12px;
		font-family: var(--daam-font-sans);
	}
	.daam-popover[hidden] { display: none; }
	.daam-popover[data-state="silent"] {
		width: min(340px, calc(100vw - 24px));
	}

	.daam-tracked-grid {
		display: grid;
		grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr);
		gap: 16px;
		align-items: stretch;
	}
	@media (max-width: 560px) {
		.daam-tracked-grid {
			grid-template-columns: minmax(0, 1fr);
		}
	}

	.daam-col-left {
		display: flex;
		flex-direction: column;
		gap: 12px;
		min-width: 0;
	}
	.daam-col-right {
		display: flex;
		flex-direction: column;
		gap: 8px;
		min-width: 0;
	}

	.daam-top-stats {
		display: flex;
		align-items: flex-end;
		justify-content: space-between;
		gap: 10px;
		padding-bottom: 10px;
		border-bottom: 1px solid var(--daam-border);
	}
	.daam-stat-pair {
		display: flex;
		align-items: baseline;
		gap: 16px;
	}
	.daam-stat {
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.daam-stat-label {
		font-size: 10.5px;
		font-weight: 500;
		color: var(--daam-subtle-ink);
		letter-spacing: 0.01em;
	}
	.daam-stat-value {
		font-size: 14.5px;
		font-weight: 600;
		color: var(--daam-fg);
		font-variant-numeric: tabular-nums;
		letter-spacing: -0.015em;
		line-height: 1.1;
	}

	.daam-verdict-pill {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 4px 10px;
		border-radius: 9999px;
		border: 1px solid var(--daam-neutral-border);
		background: var(--daam-neutral-bg);
		color: var(--daam-neutral);
		font-size: 11px;
		font-weight: 600;
		line-height: 1.1;
		white-space: nowrap;
	}
	.daam-verdict-pill[data-tone="positive"] {
		color: var(--daam-positive);
		border-color: var(--daam-positive-border);
		background: var(--daam-positive-bg);
	}
	.daam-verdict-pill[data-tone="warning"] {
		color: var(--daam-warning);
		border-color: var(--daam-warning-border);
		background: var(--daam-warning-bg);
	}
	.daam-verdict-pill[data-tone="negative"] {
		color: var(--daam-negative);
		border-color: var(--daam-negative-border);
		background: var(--daam-negative-bg);
	}
	.daam-verdict-dot {
		width: 7px;
		height: 7px;
		border-radius: 9999px;
		flex-shrink: 0;
		background: currentColor;
	}

	.daam-chart-block {
		display: flex;
		flex-direction: column;
		gap: 8px;
		flex: 1;
	}
	.daam-chart-header {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 8px;
	}
	.daam-chart-titles {
		display: flex;
		flex-direction: column;
		gap: 2px;
		min-width: 0;
	}
	.daam-section-title {
		font-size: 11.5px;
		font-weight: 600;
		color: var(--daam-fg);
		letter-spacing: -0.005em;
		line-height: 1.2;
	}
	.daam-store-subtitle {
		font-size: 10.5px;
		font-weight: 500;
		color: var(--daam-subtle-ink);
		line-height: 1.2;
		white-space: nowrap;
	}

	.daam-range-tabs {
		display: inline-flex;
		gap: 2px;
		padding: 2px;
		border-radius: 9999px;
		background: var(--daam-bg-subtle);
		border: 1px solid var(--daam-border);
		flex-shrink: 0;
	}
	.daam-range-btn {
		border: 0;
		background: transparent;
		color: var(--daam-subtle-ink);
		font-family: var(--daam-font-sans);
		font-size: 10.5px;
		font-weight: 500;
		padding: 3px 7px;
		border-radius: 9999px;
		cursor: pointer;
		line-height: 1;
		transition: background-color 150ms ease, color 150ms ease, box-shadow 150ms ease;
	}
	.daam-range-btn:hover { color: var(--daam-fg); }
	.daam-range-btn[aria-pressed="true"] {
		background: var(--daam-glass-active);
		color: var(--daam-fg);
		font-weight: 600;
		box-shadow: 0 1px 4px rgba(0, 0, 0, 0.12);
	}

	.daam-chart-wrap {
		position: relative;
		flex: 1;
		min-height: 124px;
		padding: 6px 4px 4px;
		border-radius: 14px;
		background: var(--daam-bg-subtle);
		border: 1px solid var(--daam-border);
		box-shadow: var(--daam-specular);
		cursor: crosshair;
		touch-action: none;
	}
	.daam-sparkline {
		width: 100%;
		height: 112px;
		display: block;
		overflow: visible;
	}
	.daam-usual-label {
		font-family: var(--daam-font-sans);
		font-size: 8.5px;
		font-weight: 600;
		fill: var(--daam-subtle-ink);
		letter-spacing: 0.01em;
	}
	.daam-hover-dot {
		position: absolute;
		width: 9px;
		height: 9px;
		border-radius: 9999px;
		background: var(--daam-chart-stroke);
		border: 2px solid var(--daam-popover-surface);
		box-shadow: 0 1px 4px rgba(0, 0, 0, 0.25);
		transform: translate(-50%, -50%);
		pointer-events: none;
		opacity: 0;
		transition: opacity 100ms ease;
	}
	.daam-hover-dot.is-visible { opacity: 1; }
	.daam-tooltip {
		position: absolute;
		top: 8px;
		left: 0;
		transform: translateX(-50%);
		padding: 4px 8px;
		border-radius: 9999px;
		background: var(--daam-primary-bg);
		color: var(--daam-primary-fg);
		font-size: 10.5px;
		font-weight: 600;
		white-space: nowrap;
		pointer-events: none;
		opacity: 0;
		box-shadow: 0 6px 18px -6px rgba(0, 0, 0, 0.35);
		transition: opacity 120ms ease;
		font-variant-numeric: tabular-nums;
		z-index: 2;
	}
	.daam-tooltip.is-visible { opacity: 1; }

	.daam-stores-header {
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding-bottom: 10px;
		border-bottom: 1px solid var(--daam-border);
	}
	.daam-stores-hint {
		font-size: 10.5px;
		font-weight: 500;
		color: var(--daam-subtle-ink);
		line-height: 1.2;
	}
	.daam-store-list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 7px;
		max-height: 170px;
		overflow-y: auto;
	}
	.daam-store-row {
		display: flex;
		flex-direction: column;
		gap: 5px;
		padding: 10px 11px 10px 12px;
		border-radius: 14px;
		background: var(--daam-bg-subtle);
		border: 1px solid var(--daam-border);
		box-shadow: var(--daam-specular);
		cursor: default;
		user-select: none;
		transition: border-color 160ms ease, background-color 160ms ease, box-shadow 160ms ease;
	}
	.daam-store-row.active-glass-box {
		background: var(--daam-glass-active);
		border-color: var(--daam-active-box-border);
		box-shadow: var(--daam-shadow-chip), var(--daam-specular);
	}
	.daam-store-top {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 8px;
	}
	.daam-store-name {
		font-size: 12.5px;
		font-weight: 600;
		color: var(--daam-fg);
		white-space: nowrap;
	}
	.daam-store-price {
		font-size: 12.5px;
		font-weight: 600;
		color: var(--daam-fg);
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
	.daam-store-bottom {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}
	.daam-store-meta {
		font-size: 11px;
		color: var(--daam-subtle-ink);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.daam-visit-btn {
		display: inline-flex;
		align-items: center;
		gap: 3px;
		height: 24px;
		padding: 0 9px;
		border-radius: 9999px;
		background: var(--daam-secondary-bg);
		color: var(--daam-secondary-fg);
		border: 1px solid var(--daam-border);
		font-size: 10.5px;
		font-weight: 600;
		text-decoration: none;
		white-space: nowrap;
		flex-shrink: 0;
		transition: opacity 150ms ease, transform 150ms var(--daam-ease-spring);
	}
	.daam-store-row.active-glass-box .daam-visit-btn {
		background: var(--daam-primary-bg);
		color: var(--daam-primary-fg);
		border-color: var(--daam-primary-bg);
	}
	.daam-visit-btn:hover {
		opacity: 0.88;
		transform: translateY(-1px);
	}
	.daam-no-siblings {
		margin: 4px 2px 0;
		font-size: 11px;
		color: var(--daam-subtle-ink);
		line-height: 1.35;
	}

	/* Quiet Silent Tracking Body (compact 340px, zero red dots or error language) */
	.daam-silent-body {
		display: flex;
		flex-direction: column;
		gap: 8px;
		padding: 12px;
		border-radius: 14px;
		background: var(--daam-bg-subtle);
		border: 1px solid var(--daam-border);
		box-shadow: var(--daam-specular);
	}
	.daam-silent-heading {
		display: flex;
		align-items: center;
		gap: 7px;
		font-size: 12.5px;
		font-weight: 600;
		color: var(--daam-fg);
	}
	.daam-silent-dot {
		width: 6px;
		height: 6px;
		border-radius: 9999px;
		background: var(--daam-subtle-ink);
		flex-shrink: 0;
	}
	.daam-silent-copy {
		margin: 0;
		font-size: 11.5px;
		line-height: 1.45;
		color: var(--daam-muted);
	}

	.daam-popover-footer {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		padding-top: 9px;
		border-top: 1px solid var(--daam-border);
	}
	.daam-popover-footer--end {
		justify-content: flex-end;
	}
	.daam-retry-link {
		background: transparent;
		border: 1px solid var(--daam-border);
		border-radius: 9999px;
		padding: 4px 10px;
		color: var(--daam-fg);
		font-family: var(--daam-font-sans);
		font-size: 11px;
		font-weight: 500;
		cursor: pointer;
	}
	.daam-retry-link:hover { border-color: var(--daam-border-strong); }
	.daam-report {
		font-family: var(--daam-font-sans);
		font-size: 11px;
		font-weight: 500;
		color: var(--daam-subtle-ink);
		text-decoration: none;
		border-radius: 6px;
		padding: 2px 3px;
		transition: color 140ms ease;
	}
	.daam-report:hover { color: var(--daam-fg); }

	.daam-range-btn:focus-visible,
	.daam-visit-btn:focus-visible,
	.daam-report:focus-visible,
	.daam-retry-link:focus-visible {
		outline: none;
		box-shadow: 0 0 0 3px var(--daam-focus-ring);
	}

	@media (prefers-reduced-motion: reduce) {
		.daam-popover, .daam-store-row, .daam-visit-btn, .daam-range-btn, .daam-tooltip, .daam-hover-dot {
			transition-duration: 0.01ms !important;
		}
	}
`;

function formatPrice(value: number, currency: string): string {
	try {
		return new Intl.NumberFormat("en-IN", {
			style: "currency",
			currency,
			maximumFractionDigits: 0,
		}).format(value);
	} catch {
		return `${currency} ${Math.round(value)}`;
	}
}

function formatShortDate(iso: string): string {
	const ts = Date.parse(iso);
	if (!Number.isFinite(ts)) return "";
	return new Date(ts).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

function formatFreshness(history: ProductIntelligenceHistoryPoint[], dataPoints: number): string {
	if (history.length > 0) {
		const latestTs = Math.max(
			...history.map((pt) => Date.parse(pt.timestamp)).filter(Number.isFinite),
		);
		if (Number.isFinite(latestTs)) {
			const diffMins = Math.floor((Date.now() - latestTs) / 60_000);
			if (diffMins < 5) return "Updated just now";
			if (diffMins < 60) return `Updated ${diffMins}m ago`;
		}
	}
	return `${dataPoints} snapshot${dataPoints === 1 ? "" : "s"}`;
}

function filterHistoryForRange(
	history: ProductIntelligenceHistoryPoint[],
	range: ChartRange,
): ProductIntelligenceHistoryPoint[] {
	const sorted = [...history]
		.filter((pt) => Number.isFinite(pt.effectivePrice) && pt.effectivePrice > 0)
		.sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));
	if (sorted.length <= 2) return sorted;

	const latestPoint = sorted[sorted.length - 1];
	if (!latestPoint) return sorted;
	const anchorTs = Math.max(Date.parse(latestPoint.timestamp), Date.now());
	const cutoff = anchorTs - RANGE_DAYS[range] * 86_400_000;
	const filtered = sorted.filter((pt) => Date.parse(pt.timestamp) >= cutoff);
	return filtered.length >= 2 ? filtered : sorted;
}

function isCompareOffer(value: unknown): value is CompareStoreOffer {
	if (typeof value !== "object" || value === null) return false;
	const item = value as Record<string, unknown>;
	return (
		typeof item.productId === "string" &&
		typeof item.marketplace === "string" &&
		typeof item.title === "string" &&
		typeof item.price === "number" &&
		Number.isFinite(item.price) &&
		typeof item.productUrl === "string"
	);
}

interface ChartPoint {
	x: number;
	y: number;
	price: number;
	date: string;
}

/**
 * Mirrors landing/VerdictChart.tsx: draws a translucent ±10% normal band around
 * `medianPrice`, a horizontal dashed "Usual price" line at `medianPrice`, and a
 * verdict-colored endpoint dot on today's price point.
 */
function buildSparklineWidget(
	series: ProductIntelligenceHistoryPoint[],
	medianPrice: number,
	tone: ProductVerdictTone,
	currency: string,
): HTMLElement {
	const wrap = el("div", { className: "daam-chart-wrap" });
	const tooltip = el("div", {
		className: "daam-tooltip",
		role: "status",
		"aria-live": "polite",
	});
	const hoverDot = el("div", { className: "daam-hover-dot", "aria-hidden": "true" });

	const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
	svg.setAttribute("class", "daam-sparkline");
	svg.setAttribute("viewBox", `0 0 ${CHART_W} ${CHART_H}`);
	svg.setAttribute("role", "img");
	svg.setAttribute("aria-label", "Price history compared against usual price");

	const hasMedian = Number.isFinite(medianPrice) && medianPrice > 0;
	const bandTopPrice = hasMedian ? medianPrice * 1.1 : 0;
	const bandBottomPrice = hasMedian ? medianPrice * 0.9 : 0;

	const rawPrices = series.map((pt) => pt.effectivePrice);
	const domainPrices = hasMedian
		? [...rawPrices, bandTopPrice, bandBottomPrice]
		: rawPrices;
	const rawMin = domainPrices.length > 0 ? Math.min(...domainPrices) : 0;
	const rawMax = domainPrices.length > 0 ? Math.max(...domainPrices) : 1;
	const rawSpan = Math.max(rawMax - rawMin, 1);
	const padPrice = rawSpan * 0.08;
	const minPrice = rawMin - padPrice;
	const maxPrice = rawMax + padPrice;
	const span = Math.max(maxPrice - minPrice, 1);

	const padX = 8;
	const padTop = 14;
	const padBottom = 96;
	const yFor = (price: number): number =>
		padBottom - ((price - minPrice) / span) * (padBottom - padTop);

	// 1. Subtle translucent ±10% band around medianPrice
	if (hasMedian) {
		const yBandTop = yFor(bandTopPrice);
		const yBandBottom = yFor(bandBottomPrice);
		const bandRect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
		bandRect.setAttribute("x", "0");
		bandRect.setAttribute("y", yBandTop.toFixed(1));
		bandRect.setAttribute("width", String(CHART_W));
		bandRect.setAttribute("height", Math.max(1, yBandBottom - yBandTop).toFixed(1));
		bandRect.setAttribute("rx", "4");
		bandRect.setAttribute("fill", "var(--daam-band-fill)");
		svg.append(bandRect);

		// 2. Horizontal dashed "Usual price" line at medianPrice
		const yMedian = yFor(medianPrice);
		const medianLine = document.createElementNS("http://www.w3.org/2000/svg", "line");
		medianLine.setAttribute("x1", "0");
		medianLine.setAttribute("x2", String(CHART_W));
		medianLine.setAttribute("y1", yMedian.toFixed(1));
		medianLine.setAttribute("y2", yMedian.toFixed(1));
		medianLine.setAttribute("stroke", "var(--daam-border-strong)");
		medianLine.setAttribute("stroke-width", "1");
		medianLine.setAttribute("stroke-dasharray", "3 4");
		svg.append(medianLine);

		const usualText = document.createElementNS("http://www.w3.org/2000/svg", "text");
		usualText.setAttribute("class", "daam-usual-label");
		usualText.setAttribute("x", "6");
		usualText.setAttribute("y", Math.max(10, yMedian - 4).toFixed(1));
		usualText.textContent = "Usual price";
		svg.append(usualText);
	}

	const coords: ChartPoint[] = series.map((pt, idx) => ({
		x:
			series.length === 1
				? CHART_W / 2
				: padX + (idx / (series.length - 1)) * (CHART_W - padX * 2),
		y: yFor(pt.effectivePrice),
		price: pt.effectivePrice,
		date: formatShortDate(pt.timestamp),
	}));

	const lineD = coords
		.map((pt, i) => `${i === 0 ? "M" : "L"} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
		.join(" ");

	const linePath = document.createElementNS("http://www.w3.org/2000/svg", "path");
	linePath.setAttribute("d", lineD);
	linePath.setAttribute("fill", "none");
	linePath.setAttribute("stroke", "var(--daam-chart-stroke)");
	linePath.setAttribute("stroke-width", "2");
	linePath.setAttribute("stroke-linecap", "round");
	linePath.setAttribute("stroke-linejoin", "round");
	svg.append(linePath);

	const hoverGuide = document.createElementNS("http://www.w3.org/2000/svg", "line");
	hoverGuide.setAttribute("x1", "0");
	hoverGuide.setAttribute("y1", "8");
	hoverGuide.setAttribute("x2", "0");
	hoverGuide.setAttribute("y2", "104");
	hoverGuide.setAttribute("stroke", "var(--daam-border-strong)");
	hoverGuide.setAttribute("stroke-width", "1");
	hoverGuide.setAttribute("stroke-dasharray", "2 3");
	hoverGuide.setAttribute("opacity", "0");
	svg.append(hoverGuide);

	// 3. Crisp colored endpoint dot matching verdict tone (ring keeps it readable on the line)
	const lastPt = coords[coords.length - 1];
	if (lastPt) {
		const endpointDot = document.createElementNS("http://www.w3.org/2000/svg", "circle");
		endpointDot.setAttribute("cx", lastPt.x.toFixed(1));
		endpointDot.setAttribute("cy", lastPt.y.toFixed(1));
		endpointDot.setAttribute("r", "4.5");
		endpointDot.setAttribute("fill", TONE_COLOR_VAR[tone]);
		endpointDot.setAttribute("stroke", "var(--daam-popover-surface)");
		endpointDot.setAttribute("stroke-width", "2");
		svg.append(endpointDot);
	}

	wrap.append(tooltip, hoverDot, svg);

	const hideHover = (): void => {
		hoverGuide.setAttribute("opacity", "0");
		hoverDot.classList.remove("is-visible");
		tooltip.classList.remove("is-visible");
	};

	const onPointer = (clientX: number): void => {
		if (coords.length === 0) return;
		const wrapRect = wrap.getBoundingClientRect();
		const svgRect = svg.getBoundingClientRect();
		if (svgRect.width <= 0 || wrapRect.width <= 0) return;
		const relX = Math.max(0, Math.min(svgRect.width, clientX - svgRect.left));
		const targetX = (relX / svgRect.width) * CHART_W;

		let closest = coords[0];
		if (!closest) return;
		let minDist = Math.abs(closest.x - targetX);
		for (const pt of coords) {
			const dist = Math.abs(pt.x - targetX);
			if (dist < minDist) {
				minDist = dist;
				closest = pt;
			}
		}

		hoverGuide.setAttribute("x1", closest.x.toFixed(1));
		hoverGuide.setAttribute("x2", closest.x.toFixed(1));
		hoverGuide.setAttribute("opacity", "1");

		const dotLeft = svgRect.left - wrapRect.left + (closest.x / CHART_W) * svgRect.width;
		const dotTop = svgRect.top - wrapRect.top + (closest.y / CHART_H) * svgRect.height;
		hoverDot.style.left = `${dotLeft}px`;
		hoverDot.style.top = `${dotTop}px`;
		hoverDot.classList.add("is-visible");

		tooltip.textContent = closest.date
			? `${closest.date} · ${formatPrice(closest.price, currency)}`
			: formatPrice(closest.price, currency);
		const clampedX = Math.max(58, Math.min(wrapRect.width - 58, dotLeft));
		tooltip.style.left = `${clampedX}px`;
		tooltip.classList.add("is-visible");
	};

	wrap.addEventListener("pointermove", (e) => onPointer(e.clientX));
	wrap.addEventListener("pointerdown", (e) => onPointer(e.clientX));
	wrap.addEventListener("pointerleave", hideHover);

	return wrap;
}

export class Popover {
	readonly element = el("div", {
		className: "daam-popover",
		role: "dialog",
		"aria-label": "Daam price history and store comparison",
		hidden: true,
	});
	private currentState: ChipState;
	private isOpen = false;
	private selectedRange: ChartRange = "1M";
	private siblingOffers: CompareStoreOffer[] = [];
	private offersLoadedForKey: string | null = null;
	private offersLoading = false;
	private offersRequestId = 0;
	private stopAutoUpdate: (() => void) | null = null;
	private positionRequest = 0;

	constructor(
		private readonly shadowRoot: ShadowRoot,
		private readonly host: HTMLElement,
		private readonly anchor: HTMLElement,
		private readonly onRetry: () => void,
		private readonly onOpenChange: (open: boolean) => void,
		initialState: ChipState,
	) {
		const styles = el("style", { textContent: POPOVER_STYLES });
		this.shadowRoot.append(styles, this.element);
		this.currentState = initialState;
		this.render();
		document.addEventListener("keydown", this.onKeyDown);
	}

	setState(state: ChipState): void {
		const nextKey =
			state.status === "ready"
				? `${state.payload.platform}:${state.payload.productId}`
				: null;
		if (nextKey !== this.offersLoadedForKey) {
			this.siblingOffers = [];
			this.offersLoadedForKey = null;
			this.offersLoading = false;
			this.offersRequestId += 1;
		}
		this.currentState = state;
		this.render();
		if (this.isOpen) {
			this.ensureCompareOffersLoaded();
			void this.position();
		}
	}

	toggle(): void {
		this.isOpen = !this.isOpen;
		this.element.hidden = !this.isOpen;
		this.onOpenChange(this.isOpen);
		if (this.isOpen) {
			this.render();
			this.ensureCompareOffersLoaded();
			this.stopAutoUpdate?.();
			this.stopAutoUpdate = autoUpdate(this.anchor, this.element, () => {
				void this.position();
			});
			void this.position();
			document.addEventListener("pointerdown", this.onOutsideClick, true);
		} else {
			this.stopAutoUpdate?.();
			this.stopAutoUpdate = null;
			this.positionRequest += 1;
			document.removeEventListener("pointerdown", this.onOutsideClick, true);
		}
	}

	destroy(): void {
		this.stopAutoUpdate?.();
		this.stopAutoUpdate = null;
		this.positionRequest += 1;
		this.offersRequestId += 1;
		document.removeEventListener("keydown", this.onKeyDown);
		document.removeEventListener("pointerdown", this.onOutsideClick, true);
	}

	private ensureCompareOffersLoaded(): void {
		if (this.currentState.status !== "ready") return;
		const { payload } = this.currentState;
		const key = `${payload.platform}:${payload.productId}`;
		if (this.offersLoadedForKey === key || this.offersLoading) return;

		this.offersLoading = true;
		this.offersLoadedForKey = key;
		const requestId = ++this.offersRequestId;
		this.render();

		try {
			void browser.runtime
				.sendMessage({
					type: "FETCH_COMPARE_OFFERS",
					platform: payload.platform,
					productId: payload.productId,
					title: payload.title,
					brand: payload.brand ?? null,
				})
				.then((result: unknown) => {
					if (requestId !== this.offersRequestId) return;
					const offersRaw =
						result && typeof result === "object" && "offers" in result
							? (result as { offers?: unknown }).offers
							: [];
					this.siblingOffers = Array.isArray(offersRaw)
						? offersRaw.filter(isCompareOffer)
						: [];
					this.offersLoading = false;
					if (this.isOpen) {
						this.render();
						void this.position();
					}
				})
				.catch(() => {
					if (requestId !== this.offersRequestId) return;
					this.siblingOffers = [];
					this.offersLoading = false;
					if (this.isOpen) {
						this.render();
					}
				});
		} catch {
			this.siblingOffers = [];
			this.offersLoading = false;
		}
	}

	private readonly onKeyDown = (event: KeyboardEvent): void => {
		if (event.key === "Escape" && this.isOpen) {
			this.toggle();
		}
	};

	private readonly onOutsideClick = (event: PointerEvent): void => {
		if (event.target instanceof Node && !this.host.contains(event.target)) {
			this.toggle();
		}
	};

	private async position(): Promise<void> {
		const request = ++this.positionRequest;
		let result: Awaited<ReturnType<typeof computePosition>>;
		try {
			result = await computePosition(this.anchor, this.element, {
				strategy: "fixed",
				placement: "bottom-start",
				middleware: [offset(8), flip({ padding: 8 }), shift({ padding: 8 })],
			});
		} catch {
			return;
		}
		if (!this.isOpen || request !== this.positionRequest) {
			return;
		}
		this.element.style.left = `${result.x}px`;
		this.element.style.top = `${result.y}px`;
	}

	private render(): void {
		if (this.currentState.status === "ready") {
			this.element.dataset.state = "tracked";
			this.element.replaceChildren(
				this.renderTrackedGrid(this.currentState),
				this.renderFooter(this.currentState, false),
			);
			return;
		}

		this.element.dataset.state = "silent";
		this.element.replaceChildren(
			this.renderSilentView(this.currentState),
			this.renderFooter(this.currentState, this.currentState.status === "error"),
		);
	}

	private renderTrackedGrid(
		state: Extract<ChipState, { status: "ready" }>,
	): HTMLElement {
		const { intelligence, payload, context } = state;
		const storeName = PLATFORM_LABELS[payload.platform] ?? "Current Store";
		const series = filterHistoryForRange(intelligence.history, this.selectedRange);
		const seriesPrices = series.map((pt) => pt.effectivePrice);
		const lowPrice =
			seriesPrices.length > 0 ? Math.min(...seriesPrices) : intelligence.stats.minPrice;
		const highPrice =
			seriesPrices.length > 0 ? Math.max(...seriesPrices) : intelligence.stats.maxPrice;

		// Left column: Lowest/Highest + colored verdict dot pill + upgraded VerdictChart sparkline
		const statsRow = el(
			"div",
			{ className: "daam-top-stats" },
			el(
				"div",
				{ className: "daam-stat-pair" },
				el(
					"div",
					{ className: "daam-stat" },
					el("span", { className: "daam-stat-label", textContent: "Lowest" }),
					el("span", {
						className: "daam-stat-value",
						textContent: formatPrice(lowPrice, payload.currency),
					}),
				),
				el(
					"div",
					{ className: "daam-stat" },
					el("span", { className: "daam-stat-label", textContent: "Highest" }),
					el("span", {
						className: "daam-stat-value",
						textContent: formatPrice(highPrice, payload.currency),
					}),
				),
			),
			el(
				"span",
				{
					className: "daam-verdict-pill",
					"data-tone": intelligence.verdict.tone,
				},
				el("span", { className: "daam-verdict-dot", "aria-hidden": "true" }),
				el("span", { textContent: intelligence.verdict.label }),
			),
		);

		const rangeTabs = el("div", {
			className: "daam-range-tabs",
			role: "group",
			"aria-label": "History timeframe",
		});
		for (const range of RANGES) {
			rangeTabs.append(
				el("button", {
					type: "button",
					className: "daam-range-btn",
					"aria-pressed": String(this.selectedRange === range),
					textContent: range,
					onClick: () => {
						this.selectedRange = range;
						this.render();
					},
				}),
			);
		}

		const freshness = formatFreshness(intelligence.history, intelligence.stats.dataPoints);
		const chartHeader = el(
			"div",
			{ className: "daam-chart-header" },
			el(
				"div",
				{ className: "daam-chart-titles" },
				el("span", { className: "daam-section-title", textContent: "Price History" }),
				el("span", {
					className: "daam-store-subtitle",
					textContent: `${storeName} · ${this.selectedRange} · ${freshness}`,
				}),
			),
			rangeTabs,
		);

		const leftCol = el(
			"div",
			{ className: "daam-col-left" },
			statsRow,
			el(
				"div",
				{ className: "daam-chart-block" },
				chartHeader,
				buildSparklineWidget(
					series,
					intelligence.stats.medianPrice,
					intelligence.verdict.tone,
					payload.currency,
				),
			),
		);

		// Right column: active store + real matched sibling stores (no fake filler card)
		const storeList = el("ul", { className: "daam-store-list" });
		const currentRow = el(
			"li",
			{ className: "daam-store-row active-glass-box" },
			el(
				"div",
				{ className: "daam-store-top" },
				el("span", { className: "daam-store-name", textContent: storeName }),
				el("span", {
					className: "daam-store-price",
					textContent: formatPrice(intelligence.stats.currentPrice, payload.currency),
				}),
			),
			el(
				"div",
				{ className: "daam-store-bottom" },
				el("span", {
					className: "daam-store-meta",
					textContent: "This page",
				}),
				el("a", {
					className: "daam-visit-btn",
					href: payload.productUrl || context.pageUrl,
					target: "_blank",
					rel: "noopener noreferrer",
					textContent: "Visit ↗",
					onClick: (event: Event) => event.stopPropagation(),
				}),
			),
		);
		storeList.append(currentRow);

		for (const offer of this.siblingOffers) {
			const metaText = !offer.inStock
				? "Out of stock"
				: offer.deliveryEta
					? offer.deliveryEta
					: "Tracked listing";
			storeList.append(
				el(
					"li",
					{ className: "daam-store-row" },
					el(
						"div",
						{ className: "daam-store-top" },
						el("span", { className: "daam-store-name", textContent: offer.marketplace }),
						el("span", {
							className: "daam-store-price",
							textContent: formatPrice(offer.price, payload.currency),
						}),
					),
					el(
						"div",
						{ className: "daam-store-bottom" },
						el("span", { className: "daam-store-meta", textContent: metaText }),
						el("a", {
							className: "daam-visit-btn",
							href: offer.productUrl,
							target: "_blank",
							rel: "noopener noreferrer",
							textContent: "Visit ↗",
							onClick: (event: Event) => event.stopPropagation(),
						}),
					),
				),
			);
		}

		const rightCol = el(
			"div",
			{ className: "daam-col-right" },
			el(
				"div",
				{ className: "daam-stores-header" },
				el("span", { className: "daam-section-title", textContent: "Compare Stores" }),
				el("span", {
					className: "daam-stores-hint",
					textContent:
						this.siblingOffers.length > 0
							? `${this.siblingOffers.length + 1} stores tracked`
							: "Live store matches",
				}),
			),
			storeList,
		);

		if (this.siblingOffers.length === 0) {
			rightCol.append(
				el("p", {
					className: "daam-no-siblings",
					textContent: this.offersLoading
						? "Checking other stores..."
						: "No other stores tracked yet",
				}),
			);
		}

		return el("div", { className: "daam-tracked-grid" }, leftCol, rightCol);
	}

	private renderSilentView(
		state: Exclude<ChipState, { status: "ready" }>,
	): HTMLElement {
		let copy =
			"We're checking price history for this item. Comparisons will appear here automatically as snapshots arrive.";
		if (state.status === "tracking") {
			copy = `We just spotted ${state.payload.title} at ${formatPrice(state.payload.dealPrice, state.payload.currency)}. Price history and store comparisons will appear here automatically as snapshots arrive.`;
		} else if (state.status === "unavailable") {
			copy =
				"We couldn't confirm a current price on this page yet. Tracking will resume automatically once a price is visible.";
		} else if (state.status === "error") {
			copy =
				"Price history is temporarily unavailable. Check back shortly or retry below.";
		}

		return el(
			"div",
			{ className: "daam-silent-body" },
			el(
				"div",
				{ className: "daam-silent-heading" },
				el("span", { className: "daam-silent-dot", "aria-hidden": "true" }),
				el("span", { textContent: "Tracking price" }),
			),
			el("p", { className: "daam-silent-copy", textContent: copy }),
		);
	}

	private renderFooter(state: ChipState, showRetry: boolean): HTMLElement {
		const footer = el("footer", {
			className: showRetry
				? "daam-popover-footer"
				: "daam-popover-footer daam-popover-footer--end",
		});
		if (showRetry) {
			footer.append(
				el("button", {
					type: "button",
					className: "daam-retry-link",
					textContent: "Retry",
					onClick: this.onRetry,
				}),
			);
		}
		footer.append(
			createReportButton(
				{
					...state.context,
					errorCode:
						state.status === "error" || state.status === "unavailable"
							? state.errorCode
							: "PRICE_HISTORY_FEEDBACK",
				},
				{ label: "Report price mismatch", source: "popover" },
			),
		);
		return footer;
	}
}
