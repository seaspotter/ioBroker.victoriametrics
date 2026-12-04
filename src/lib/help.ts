/**
 * The answer of the message `help`: what the instance answers, written for an AI agent and for script authors.
 * Keep it in sync with `onMessage` in main.ts.
 */

/**
 * Every command the instance answers; `write` = it changes data or the instance; `standard` = it follows the shared
 * catalog of sendTo commands (HELP.md of ioBroker.assistant), the same in history, sql, influxdb and recorder
 */
export const COMMANDS: { command: string; write: boolean; standard?: string }[] = [
    { command: 'help', write: false },
    { command: 'getHistory', write: false, standard: 'history.getHistory' },
    { command: 'aggregate', write: false, standard: 'history.aggregate' },
    { command: 'lastChange', write: false, standard: 'history.lastChange' },
    { command: 'features', write: false },
    { command: 'storeState', write: true },
    { command: 'deleteAll', write: true },
    { command: 'testConnection', write: false },
];

export const HELP = `ioBroker.victoriametrics: stores the history of the states that are enabled for it (per state in the
object settings) in VictoriaMetrics. An agent can read the course of a state, get one number for a period, and, only
on the user's request, store or delete values.

Times (start, end, ts): milliseconds since 1970 or a date text such as "2026-11-19T08:00" (local time of the host).
Times in the answers are milliseconds since 1970.

Layout: one time series per state; the metric name is derived from the ID (or the setting "metric name"), the unit,
the room etc. are labels. VictoriaMetrics stores numbers only: booleans are 1/0, texts are not stored.

Commands (sendTo victoriametrics.0): getHistory, aggregate and lastChange are standard commands of the shared catalog
of ioBroker (family history): the same names, parameters and answers in history, sql, influxdb and recorder.
- help {}: this text and the list of commands: {help, commands: [{command, write, standard?}]}.
- getHistory {id, options: {start?, end?, aggregate?, count?, step?, ...}}: the course of one state:
  {result: [{ts, val, id?}], step, sessionId}, on an error {result: [], error}. id: one state, or "*" for the newest
  values of all logged states (not aggregated). aggregate: average (default), min, max, minmax, total, count,
  percentile, quantile, integral, none, onchange; min, max, average, total and count are computed by VictoriaMetrics.
  intervalBorders: [ms, ...] ascending borders of the intervals instead of start, end and step.
- aggregate {id, start, end?, fn, value?}: one number for a period: {value, ts?, unit?, count}. fn: min, max (ts =
  when), avg, sum, count (with value: how often the state became it), delta (how much a counter rose, resets
  included), first, last, integral (value x hours: W gives Wh), duration (with value: how many seconds the state had
  it). end: default now. count: the stored values in the period, at most 50000 (else reason TOO_MANY_VALUES).
  Errors: {error, reason} (reason BAD_REQUEST for a wrong parameter).
- lastChange {id, value?, before?}: when the state last changed (to value): {ts, val}; before: only the values
  before this time. Reason NOT_FOUND if it never had the value; only the newest 10000 stored values are searched:
  limited true = it had it already then.
- features {}: {supportedFeatures: [storeState, deleteAll]}; there is no update, delete or deleteRange.
- storeState {id, state: {ts, val, ack?} or a list of them, rules?} or [{id, state, rules?}]: writes values, also of a
  state that is not logged; rules: true applies the value filters and rounding: {success, successCount} or {error}.
- deleteAll {id} or [{id}]: deletes every value of these states: {success} or {error}. Needs the VictoriaMetrics
  delete API to be reachable.
- testConnection {config}: for the settings, not for agents.

How to talk to the user:
- Find the state first (search the objects); name states by their name, give times in local time and values with
  their unit.
- For a longer period request one value per interval (aggregate average with start and count 24 to 200) instead of
  every stored value. For one number of a period (the highest value, how often, how long, how much) use the command
  aggregate, for "when was it last ..." lastChange.
- storeState and deleteAll change the database: never without the user's explicit request. Deleted values cannot
  be restored: name the state and ask for confirmation first.`;
