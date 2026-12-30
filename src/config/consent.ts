export const TERMS_CONSENT_KEY = "daam_terms_consent";
export const CURRENT_TERMS_VERSION = "1.0";

export interface ConsentState {
	termsAccepted: boolean;
	termsVersion: string;
	acceptedAt: string;
}

function isConsentState(value: unknown): value is ConsentState {
	if (typeof value !== "object" || value === null || Array.isArray(value)) {
		return false;
	}
	const record = value as Record<string, unknown>;
	return (
		typeof record.termsAccepted === "boolean" &&
		typeof record.termsVersion === "string" &&
		typeof record.acceptedAt === "string"
	);
}

export async function getConsentState(): Promise<ConsentState | null> {
	try {
		const stored = await browser.storage.local.get(TERMS_CONSENT_KEY);
		const candidate = stored[TERMS_CONSENT_KEY];
		return isConsentState(candidate) ? candidate : null;
	} catch {
		return null;
	}
}

export async function hasAcceptedTerms(): Promise<boolean> {
	const state = await getConsentState();
	return Boolean(
		state &&
			state.termsAccepted === true &&
			state.termsVersion === CURRENT_TERMS_VERSION &&
			state.acceptedAt.length > 0,
	);
}

export async function saveTermsAcceptance(): Promise<ConsentState> {
	const next: ConsentState = {
		termsAccepted: true,
		termsVersion: CURRENT_TERMS_VERSION,
		acceptedAt: new Date().toISOString(),
	};
	await browser.storage.local.set({ [TERMS_CONSENT_KEY]: next });
	return next;
}
