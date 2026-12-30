import type {
	ProductIntelligenceResponse,
	ProductPayload,
	ProductVerdictTone,
	StorePlatform,
} from "../../contracts/index";
import { el } from "../primitives/dom";
import { DAAM_TOKENS } from "../primitives/tokens";
import { Popover } from "./Popover";
import type { ReportContext } from "./ReportButton";

export type ChipContext = ReportContext & { platform: StorePlatform };

export type ChipState =
	| { status: "loading"; context: ChipContext }
	| { status: "tracking"; context: ChipContext; payload: ProductPayload }
	| {
			status: "ready";
			context: ChipContext;
			payload: ProductPayload;
			intelligence: ProductIntelligenceResponse;
	  }
	| { status: "error"; context: ChipContext; reason: string; errorCode: string }
	| { status: "unavailable"; context: ChipContext; reason: string; errorCode: string };

const CHIP_STYLES = `
	${DAAM_TOKENS}
	.daam-chip {
		display: inline-flex;
		align-items: center;
		gap: 7px;
		height: 32px;
		max-width: min(340px, calc(100vw - 16px));
		padding: 0 11px 0 8px;
		border-radius: 9999px;
		border: 1px solid var(--daam-border);
		background: var(--daam-bg);
		color: var(--daam-fg);
		font-family: var(--daam-font-sans);
		font-size: 12px;
		font-weight: 500;
		line-height: 1;
		cursor: pointer;
		box-shadow: var(--daam-shadow-chip), var(--daam-specular);
		-webkit-backdrop-filter: blur(12px) saturate(125%);
		backdrop-filter: blur(12px) saturate(125%);
		transition:
			transform 170ms var(--daam-ease-spring),
			border-color 160ms ease,
			box-shadow 170ms ease,
			background-color 180ms ease,
			color 180ms ease;
		contain: layout style paint;
	}
	.daam-chip:hover {
		border-color: var(--daam-border-strong);
		box-shadow: var(--daam-shadow-chip-hover), var(--daam-specular);
		transform: translateY(-1px);
	}
	.daam-chip:active {
		transform: scale(0.98);
	}
	.daam-chip:focus-visible {
		outline: none;
		box-shadow: 0 0 0 3px var(--daam-focus-ring);
	}
	.daam-pill-mark {
		width: 19px;
		height: 19px;
		border-radius: 9999px;
		background: var(--daam-primary-bg);
		color: var(--daam-primary-fg);
		display: inline-flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
	}
	.daam-pill-mark svg {
		width: 13px;
		height: 13px;
		display: block;
	}
	.daam-pill-content {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		min-width: 0;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		letter-spacing: -0.005em;
		font-variant-numeric: tabular-nums;
	}
	.daam-pill-sep {
		color: var(--daam-subtle-ink);
		font-weight: 400;
	}
	.daam-verdict-dot {
		width: 7px;
		height: 7px;
		border-radius: 9999px;
		flex-shrink: 0;
		background: var(--daam-neutral);
	}
	.daam-verdict-dot[data-tone="positive"] { background: var(--daam-positive); }
	.daam-verdict-dot[data-tone="neutral"] { background: var(--daam-neutral); }
	.daam-verdict-dot[data-tone="warning"] { background: var(--daam-warning); }
	.daam-verdict-dot[data-tone="negative"] { background: var(--daam-negative); }
	.daam-pill-verdict {
		font-weight: 600;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.daam-chip[data-state="silent"] .daam-pill-content {
		color: var(--daam-muted);
	}
	.daam-pill-chevron {
		width: 13px;
		height: 13px;
		color: var(--daam-subtle-ink);
		transition: transform 220ms var(--daam-ease-popover);
		flex-shrink: 0;
	}
	.daam-chip[aria-expanded="true"] .daam-pill-chevron {
		transform: rotate(180deg);
	}
	@media (prefers-reduced-motion: reduce) {
		.daam-chip, .daam-pill-chevron { transition-duration: 0.01ms !important; }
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

function createMonogramMark(): HTMLSpanElement {
	const wrap = el("span", { className: "daam-pill-mark", "aria-hidden": "true" });
	const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
	svg.setAttribute("viewBox", "0 0 36 36");
	svg.setAttribute("fill", "none");

	const letterD = document.createElementNS("http://www.w3.org/2000/svg", "path");
	letterD.setAttribute("fill-rule", "evenodd");
	letterD.setAttribute("clip-rule", "evenodd");
	letterD.setAttribute(
		"d",
		"M4 4.2H18C27.2 4.2 32.5 9.8 32.5 18C32.5 26.2 27.2 31.8 18 31.8H4V30.6C5.5 30.6 6.2 29.8 6.2 28.2V7.8C6.2 6.2 5.5 5.4 4 5.4V4.2ZM10.8 5.5V30.5H17.6C23.8 30.5 27.7 25.8 27.7 18C27.7 10.2 23.8 5.5 17.6 5.5H10.8Z",
	);
	letterD.setAttribute("fill", "currentColor");

	const zigzag = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
	zigzag.setAttribute("points", "13.2,13 16.8,18.4 19.6,14.8 22.8,21.6");
	zigzag.setAttribute("stroke", "currentColor");
	zigzag.setAttribute("stroke-width", "2.1");
	zigzag.setAttribute("stroke-linecap", "round");
	zigzag.setAttribute("stroke-linejoin", "round");

	const arrowTip = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
	arrowTip.setAttribute("points", "20.1,21.2 23.1,22.2 23.4,19.1");
	arrowTip.setAttribute("stroke", "currentColor");
	arrowTip.setAttribute("stroke-width", "2.1");
	arrowTip.setAttribute("stroke-linecap", "round");
	arrowTip.setAttribute("stroke-linejoin", "round");

	svg.append(letterD, zigzag, arrowTip);
	wrap.append(svg);
	return wrap;
}

function createChevron(): SVGSVGElement {
	const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
	svg.setAttribute("class", "daam-pill-chevron");
	svg.setAttribute("viewBox", "0 0 24 24");
	svg.setAttribute("fill", "none");
	svg.setAttribute("stroke", "currentColor");
	svg.setAttribute("stroke-width", "2.1");
	svg.setAttribute("stroke-linecap", "round");
	svg.setAttribute("stroke-linejoin", "round");
	svg.setAttribute("aria-hidden", "true");
	const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
	path.setAttribute("d", "m6 9 6 6 6-6");
	svg.append(path);
	return svg;
}

function getDisplay(state: ChipState): {
	silent: boolean;
	price?: string;
	verdictLabel?: string;
	tone?: ProductVerdictTone;
	ariaLabel: string;
} {
	if (state.status === "ready") {
		const price = formatPrice(
			state.intelligence.stats.currentPrice,
			state.payload.currency,
		);
		const verdictLabel = state.intelligence.verdict.label?.trim() || "Tracked";
		return {
			silent: false,
			price,
			verdictLabel,
			tone: state.intelligence.verdict.tone,
			ariaLabel: `Daam: ${price} · ${verdictLabel}`,
		};
	}
	return { silent: true, ariaLabel: "Daam: Tracking price" };
}

export class Chip {
	private readonly button = el("button", {
		className: "daam-chip",
		type: "button",
		"aria-expanded": "false",
		"aria-haspopup": "dialog",
	});
	private readonly content = el("span", { className: "daam-pill-content" });
	private readonly popover: Popover;

	constructor(
		private readonly shadowRoot: ShadowRoot,
		initialState: ChipState,
		onRetry: () => void,
	) {
		const styles = el("style", { textContent: CHIP_STYLES });
		this.button.append(createMonogramMark(), this.content, createChevron());
		this.shadowRoot.replaceChildren(styles, this.button);
		this.popover = new Popover(
			this.shadowRoot,
			this.shadowRoot.host as HTMLElement,
			this.button,
			onRetry,
			(open) => this.button.setAttribute("aria-expanded", String(open)),
			initialState,
		);
		this.button.addEventListener("click", () => {
			this.popover.toggle();
		});
		const host = this.shadowRoot.host as HTMLElement;
		for (const eventName of [
			"click",
			"mousedown",
			"mouseup",
			"pointerdown",
			"pointerup",
		] as const) {
			host.addEventListener(eventName, (event) => {
				event.stopPropagation();
			});
		}
		this.setState(initialState);
	}

	setState(state: ChipState): void {
		const display = getDisplay(state);
		if (display.silent) {
			this.content.replaceChildren(document.createTextNode("Tracking price"));
			this.button.dataset.state = "silent";
		} else {
			this.content.replaceChildren(
				el("span", { textContent: display.price }),
				el("span", { className: "daam-pill-sep", "aria-hidden": "true", textContent: "·" }),
				el("span", {
					className: "daam-verdict-dot",
					"data-tone": display.tone ?? "neutral",
					"aria-hidden": "true",
				}),
				el("span", { className: "daam-pill-verdict", textContent: display.verdictLabel }),
			);
			this.button.dataset.state = "tracked";
		}
		this.button.setAttribute("aria-label", display.ariaLabel);
		this.popover.setState(state);
	}

	destroy(): void {
		this.popover.destroy();
	}
}
