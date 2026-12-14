// Minimal browser-bundle types. Components import the data layer, not this bundle.
export const ENGINE_VERSION: string;
export const CONTRACT_VERSION: string;
export const SCHEMA_VERSION: string;
export interface EngineResult {
  calc_id: string;
  scope?: { type: string; id: string };
  state: string;
  outputs?: Record<string, unknown>;
  reasons?: { code: string; [k: string]: unknown }[];
  [k: string]: unknown;
}
export interface Evaluation { result_set: { results: EngineResult[]; [k: string]: unknown }; [k: string]: unknown }
export interface Engine { evaluate(doc: unknown, scenarioId: string): Evaluation; [k: string]: unknown }
export function createEngine(options?: unknown): Engine;
