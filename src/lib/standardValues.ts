import * as vm from './vmClient';
import type { ValueSource } from './standardHistory';
import type { Victoriametrics } from '../main';

/** Look-back windows (ms) for reading the newest values when no start is given: 1 day, 30 days, 1 year, 20 years */
const LOOKBACK_MS = [86_400_000, 30 * 86_400_000, 365 * 86_400_000, 20 * 365 * 86_400_000];

/**
 * The stored values for the shared catalog commands `aggregate` and `lastChange`, read from VictoriaMetrics.
 *
 * @param adapter - Adapter instance
 * @returns The value source
 */
export function createValueSource(
    adapter: Pick<Victoriametrics, 'connection' | 'metricNameOf' | 'getPointInfo'>,
): ValueSource {
    return {
        async read(id, { start, end, count }) {
            const name = await adapter.metricNameOf(id);
            // with a start the oldest values of the range, without it the newest ones: widen the window until enough
            const windows = start === undefined ? LOOKBACK_MS.map(ms => end - ms) : [start];
            for (const [i, from] of windows.entries()) {
                const result = await vm.exportRange(adapter.connection, name, from, end);
                if (!result.ok) {
                    throw new Error(`Reading from VictoriaMetrics failed: ${result.error}`);
                }
                if (start !== undefined) {
                    return result.points.slice(0, count);
                }
                if (result.points.length >= count || i === windows.length - 1) {
                    return result.points.slice(-count);
                }
            }
            return [];
        },
        unit: async id => (await adapter.getPointInfo(id)).unit,
    };
}
