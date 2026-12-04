import { expect } from 'chai';
import * as http from 'node:http';
import type { AddressInfo } from 'node:net';
import { COMMANDS, HELP } from './help';
import { aggregate, lastChange, type ValueSource } from './standardHistory';
import { createValueSource } from './standardValues';
import { deriveMetricName } from './metricName';
import type { ConnectionConfig } from './vmClient';

describe('aggregate and lastChange', () => {
    const DAY = 86_400_000;
    const now = Date.now();
    // the state: 0 for 3 days, 5 for 2 days, 0 for 1 day, 5 since then
    const stored = [
        { ts: now - 6 * DAY, val: 0 },
        { ts: now - 3 * DAY, val: 5 },
        { ts: now - DAY, val: 0 },
        { ts: now - 1000, val: 5 },
    ];
    let server: http.Server;
    let windows: number[];
    let failing = false;
    let cfg: ConnectionConfig;

    before(done => {
        server = http.createServer((req, res) => {
            const url = new URL(req.url || '/', 'http://localhost');
            const start = Number(url.searchParams.get('start')) * 1000;
            const end = Number(url.searchParams.get('end')) * 1000;
            windows.push(end - start);
            if (failing) {
                res.statusCode = 500;
                res.end('boom');
                return;
            }
            const inside = stored.filter(p => p.ts >= start && p.ts <= end);
            res.end(
                inside.length
                    ? `${JSON.stringify({ values: inside.map(p => p.val), timestamps: inside.map(p => p.ts) })}\n`
                    : '',
            );
        });
        server.listen(0, '127.0.0.1', () => {
            cfg = { protocol: 'http', host: '127.0.0.1', port: (server.address() as AddressInfo).port };
            done();
        });
    });

    after(done => {
        server.close(done);
    });

    beforeEach(() => {
        windows = [];
        failing = false;
    });

    const source = (): ValueSource =>
        createValueSource({
            connection: cfg,
            metricNameOf: (id: string) => Promise.resolve(deriveMetricName(id)),
            getPointInfo: () => Promise.resolve({ settings: {}, unit: 'W' }),
        });

    it('reads the oldest values of a range when a start is given', async () => {
        const values = await source().read('a', { start: now - 4 * DAY, end: now, count: 2 });
        expect(values.map(v => v.val)).to.deep.equal([5, 0]);
        expect(windows).to.have.length(1);
    });

    it('reads the newest values and widens the window until there are enough', async () => {
        const values = await source().read('a', { end: now, count: 3 });
        expect(values.map(v => v.val)).to.deep.equal([5, 0, 5]);
        expect(windows.length).to.be.greaterThan(1);
    });

    it('fails when VictoriaMetrics fails', async () => {
        failing = true;
        let message = '';
        await source()
            .read('a', { end: now, count: 1 })
            .catch((e: Error) => (message = e.message));
        expect(message).to.contain('Reading from VictoriaMetrics failed');
    });

    it('aggregate: max, count of a value and duration', async () => {
        const base = { id: 'a', start: now - 7 * DAY, end: now };
        expect(await aggregate({ ...base, fn: 'max' }, source(), now)).to.include({ value: 5, unit: 'W' });
        expect((await aggregate({ ...base, fn: 'count', value: 5 }, source(), now)).value).to.equal(2);
        // 5 from -3d to -1d, and from -1s until now
        const duration = (await aggregate({ ...base, fn: 'duration', value: 5 }, source(), now)).value as number;
        expect(duration).to.be.closeTo(2 * 86_400 + 1, 1);
    });

    it('aggregate refuses a wrong request', async () => {
        expect(await aggregate({ id: 'a', start: now, fn: 'bogus' }, source(), now)).to.include({
            reason: 'BAD_REQUEST',
        });
    });

    it('lastChange finds when the state became its current value', async () => {
        expect(await lastChange({ id: 'a' }, source(), now)).to.deep.equal({ ts: now - 1000, val: 5 });
        expect(await lastChange({ id: 'a', value: 5, before: now - 2 * DAY }, source(), now)).to.deep.equal({
            ts: now - 3 * DAY,
            val: 5,
        });
        expect(await lastChange({ id: 'a', value: 9 }, source(), now)).to.include({ reason: 'NOT_FOUND' });
    });

    it('documents every command that main.ts answers', () => {
        for (const { command } of COMMANDS) {
            expect(HELP, command).to.contain(command);
        }
    });
});
