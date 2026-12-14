/* Runs the firm engine (browser or Node). Components never import the engine bundle: they read run() results. */
import { createEngine, CONTRACT_VERSION, ENGINE_VERSION, type EngineResult } from '../../vendor/pi-fic-engine/pi-fic-engine.mjs';
import VENDOR from '../../vendor/pi-fic-engine/VENDOR.json';

export const ENGINE_INFO = { engine: ENGINE_VERSION, contract: CONTRACT_VERSION, commit: VENDOR.commit.slice(0, 7) };

let engine: ReturnType<typeof createEngine> | undefined;

export interface Run {
  results: EngineResult[];
  /** One result by calculation id (and person id for person-scoped results; P1 by default). */
  get(calc: string, person?: string): EngineResult | undefined;
  resolvedAssumptions: unknown;
}

export function run(doc: unknown): Run {
  engine ??= createEngine();
  const ev = engine.evaluate(doc, 'BASE');
  const results = ev.result_set.results;
  return {
    results,
    resolvedAssumptions: ev.resolved_assumptions,
    get: (calc, person = 'P1') =>
      results.find((r) => r.calc_id === calc && (r.scope?.type !== 'PERSON' || r.scope.id === person)) ?? results.find((r) => r.calc_id === calc),
  };
}
