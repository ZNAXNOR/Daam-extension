import { describe, expect, it } from "vitest";
import {
	extractCardProductUrl,
	sanitizeCanonicalProductUrl,
} from "../src/utils/productUrl";

describe("sanitizeCanonicalProductUrl", () => {
	it("strips tracking query params and hash fragments while preserving clean http/https URLs", () => {
		expect(
			sanitizeCanonicalProductUrl(
				"https://www.amazon.in/dp/B0DGJHBX5Y?tag=aff-21&ref=sr_1_1#reviews",
			),
		).toBe("https://www.amazon.in/dp/B0DGJHBX5Y");
		expect(
			sanitizeCanonicalProductUrl(
				"/prn/amul-milk/prid/12345?utm_source=search#top",
				"https://blinkit.com",
			),
		).toBe("https://blinkit.com/prn/amul-milk/prid/12345");
	});

	it("preserves ?pid= only for Flipkart URLs without a /p/itm slug", () => {
		expect(
			sanitizeCanonicalProductUrl(
				"https://www.flipkart.com/product/p/itme?pid=MOB123&lid=LSTMOB123#reviews",
			),
		).toBe("https://www.flipkart.com/product/p/itme?pid=MOB123");
		expect(
			sanitizeCanonicalProductUrl(
				"https://www.flipkart.com/apple-iphone-15/p/itm6ac6485515ae4?pid=MOB123&affid=xyz",
			),
		).toBe("https://www.flipkart.com/apple-iphone-15/p/itm6ac6485515ae4");
	});

	it("rejects non-http protocols and private/excluded paths", () => {
		expect(sanitizeCanonicalProductUrl("javascript:alert(1)")).toBeNull();
		expect(sanitizeCanonicalProductUrl("https://www.amazon.in/gp/cart/view.html")).toBeNull();
		expect(sanitizeCanonicalProductUrl("https://www.1mg.com/prescriptions/123")).toBeNull();
		expect(sanitizeCanonicalProductUrl("   ")).toBeNull();
	});
});

describe("extractCardProductUrl", () => {
	it("extracts and sanitizes the first valid product anchor from a card", () => {
		const card = document.createElement("div");
		card.innerHTML = `
			<a href="/checkout">Cart</a>
			<a href="/pn/tata-salt/pvid/abc-123?ref=carousel#details">Tata Salt</a>
		`;
		expect(extractCardProductUrl(card, "https://www.zeptonow.com")).toBe(
			"https://www.zeptonow.com/pn/tata-salt/pvid/abc-123",
		);
	});
});
