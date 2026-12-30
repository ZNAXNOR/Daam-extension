import type { BatchTelemetry, ProductIngestItem, StorePlatform } from "../contracts/index";

export interface BatchIngestMessage {
	type: "INGEST_BATCH";
	batchId?: string;
	platform: StorePlatform;
	items: ProductIngestItem[];
	telemetry?: BatchTelemetry;
}

export interface GetMiniVerdictsMessage {
	type: "GET_MINI_VERDICTS";
	platform: StorePlatform;
	ids: string[];
	locationKey?: string;
}

export interface RefreshConfigMessage {
	type: "REFRESH_CONFIG_IF_STALE";
}

export interface ConsentAcceptedMessage {
	type: "DAAM_CONSENT_ACCEPTED";
}

export type DaamRuntimeMessage =
	| BatchIngestMessage
	| GetMiniVerdictsMessage
	| RefreshConfigMessage
	| ConsentAcceptedMessage;
