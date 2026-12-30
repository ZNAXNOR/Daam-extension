export type DaamTheme = "light" | "dark";

export const DAAM_THEME_KEY = "daam_theme";

export function normalizeDaamTheme(value: unknown): DaamTheme | null {
	if (value === "dark" || value === "light") {
		return value;
	}
	if (value === '"dark"') {
		return "dark";
	}
	if (value === '"light"') {
		return "light";
	}
	return null;
}

export async function readExtensionTheme(): Promise<DaamTheme | null> {
	try {
		const stored = await browser.storage.local.get(DAAM_THEME_KEY);
		return normalizeDaamTheme(stored[DAAM_THEME_KEY]);
	} catch {
		return null;
	}
}

export async function writeExtensionTheme(theme: DaamTheme): Promise<void> {
	try {
		await browser.storage.local.set({ [DAAM_THEME_KEY]: theme });
	} catch {
		// Ignore storage write failures in restricted extension contexts.
	}
}

export function watchExtensionTheme(onChange: (theme: DaamTheme) => void): () => void {
	const listener = (
		changes: Record<string, { newValue?: unknown }>,
		areaName: string,
	) => {
		if (areaName !== "local" || !changes[DAAM_THEME_KEY]) {
			return;
		}
		const next = normalizeDaamTheme(changes[DAAM_THEME_KEY].newValue) ?? "light";
		onChange(next);
	};
	browser.storage.onChanged.addListener(listener);
	return () => {
		browser.storage.onChanged.removeListener(listener);
	};
}
