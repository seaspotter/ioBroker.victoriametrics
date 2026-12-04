const http = require('node:http');
const path = require('node:path');
const { expect } = require('chai');
const { tests } = require('@iobroker/testing');

// Run integration tests - See https://github.com/ioBroker/testing for a detailed explanation and further options
tests.integration(path.join(__dirname, '..'), {
    defineAdditionalTests({ suite }) {
        suite('Writing history to a mock VictoriaMetrics', getHarness => {
            it('writes a changed state with the configured filters and the unit label', async function () {
                this.timeout(60000);
                const harness = getHarness();

                const imports = [];
                const server = http.createServer((req, res) => {
                    let body = '';
                    req.on('data', chunk => (body += chunk));
                    req.on('end', () => {
                        if (req.url.startsWith('/api/v1/import')) {
                            imports.push(body);
                        }
                        res.statusCode = req.url.startsWith('/api/v1/import') ? 204 : 200;
                        res.end(req.url.startsWith('/flags') ? '-retentionPeriod="100y"\n' : 'OK');
                    });
                });
                await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));

                try {
                    await harness.changeAdapterConfig('victoriametrics', {
                        native: { protocol: 'http', host: '127.0.0.1', port: server.address().port, writeInterval: 1 },
                    });
                    await harness.objects.setObjectAsync('test.0.temperature', {
                        type: 'state',
                        common: {
                            name: 'Temperature',
                            type: 'number',
                            role: 'value.temperature',
                            unit: '°C',
                            read: true,
                            write: false,
                            custom: { 'victoriametrics.0': { enabled: true, round: 1 } },
                        },
                        native: {},
                    });
                    await harness.startAdapterAndWait();

                    // The harness reports the adapter as started once it is connected, before it has
                    // subscribed to its datapoints, so set the state until the write arrives.
                    const written = () => imports.join('\n').includes('test_0_temperature');
                    const deadline = Date.now() + 30000;
                    while (!written() && Date.now() < deadline) {
                        await harness.states.setStateAsync('test.0.temperature', { val: 21.456, ack: true });
                        await new Promise(resolve => setTimeout(resolve, 500));
                    }

                    expect(written(), 'no write of the temperature reached VictoriaMetrics').to.equal(true);
                    const series = imports
                        .join('\n')
                        .split('\n')
                        .map(line => JSON.parse(line))
                        .find(line => line.metric.__name__ === 'test_0_temperature');
                    expect(series.metric).to.deep.equal({ __name__: 'test_0_temperature', unit: '°C' });
                    expect(series.values).to.have.length.greaterThan(0);
                    expect(new Set(series.values)).to.deep.equal(new Set([21.5])); // rounded to 1 decimal
                } finally {
                    server.close();
                }
            });
        });

        suite('Outage of a mock VictoriaMetrics', getHarness => {
            it('keeps the values while VictoriaMetrics fails and writes them when it is back', async function () {
                this.timeout(90000);
                const harness = getHarness();

                let failing = true;
                let attempts = 0;
                const imports = [];
                const server = http.createServer((req, res) => {
                    let body = '';
                    req.on('data', chunk => (body += chunk));
                    req.on('end', () => {
                        if (req.url.startsWith('/api/v1/import')) {
                            if (failing) {
                                attempts++;
                                res.statusCode = 503;
                                res.end('overloaded');
                                return;
                            }
                            imports.push(body);
                            res.statusCode = 204;
                            res.end();
                            return;
                        }
                        res.end(req.url.startsWith('/flags') ? '-retentionPeriod="100y"\n' : 'OK');
                    });
                });
                await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));

                try {
                    await harness.changeAdapterConfig('victoriametrics', {
                        native: { protocol: 'http', host: '127.0.0.1', port: server.address().port, writeInterval: 1 },
                    });
                    await harness.objects.setObjectAsync('test.0.counter', {
                        type: 'state',
                        common: {
                            name: 'Counter',
                            type: 'number',
                            role: 'value',
                            read: true,
                            write: false,
                            custom: { 'victoriametrics.0': { enabled: true } },
                        },
                        native: {},
                    });
                    await harness.startAdapterAndWait();

                    // one value, set until the first failed write shows the adapter has subscribed
                    const deadline = Date.now() + 30000;
                    while (!attempts && Date.now() < deadline) {
                        await harness.states.setStateAsync('test.0.counter', { val: 42.5, ack: true });
                        await new Promise(resolve => setTimeout(resolve, 500));
                    }
                    // more failed writes than a refused batch is retried: the value must still be buffered
                    const failedUntil = Date.now() + 30000;
                    while (attempts < 13 && Date.now() < failedUntil) {
                        await new Promise(resolve => setTimeout(resolve, 500));
                    }
                    expect(attempts, 'the adapter did not retry').to.be.greaterThan(12);

                    failing = false;
                    const recovered = Date.now() + 30000;
                    while (!imports.length && Date.now() < recovered) {
                        await new Promise(resolve => setTimeout(resolve, 500));
                    }
                    expect(imports.join('\n'), 'the value was lost during the outage').to.contain('42.5');
                } finally {
                    server.close();
                }
            });
        });
    },
});
