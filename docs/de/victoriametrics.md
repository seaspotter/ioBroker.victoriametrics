# ioBroker.victoriametrics – Dokumentation (Deutsch)

Schreibt die Historie von ioBroker-Datenpunkten nativ in [VictoriaMetrics](https://victoriametrics.com/) –
über die [JSON-Lines-Import-API](https://docs.victoriametrics.com/#how-to-import-data-in-json-line-format),
mit echten Prometheus-Labels statt Feldnamen-Suffixen (wie sie z. B. beim Schreiben über die
InfluxDB-Kompatibilitätsschicht entstehen, etwa `Living_Room_Temperature_value`).

Der Adapter puffert und schreibt Datenpunkt-Änderungen nach VictoriaMetrics und beantwortet
`getHistory()`-Anfragen (damit vis-Chart-Widgets ihn direkt abfragen können) – Details und bekannte
Einschränkungen siehe [Lesepfad](#lesepfad). Für die Visualisierung außerhalb von vis (z. B. Grafana)
VictoriaMetrics direkt per PromQL abfragen. Der Adapter ist im ioBroker-Repository *latest* (Beta) verfügbar.

Die Dokumentation in englischer Sprache steht in der [README](../../README.md).

## Voraussetzungen

- Eine laufende VictoriaMetrics-Instanz (Single-Node), erreichbar per HTTP(S) – siehe
  [Installation von VictoriaMetrics](#installation-von-victoriametrics) unten
- ioBroker js-controller >= 6.0.11, Admin >= 7.7.2, Node.js >= 22.19.0

## Installation von VictoriaMetrics

VictoriaMetrics läuft als einzelne, eigenständige Binary/Docker-Image – kein separater
Datenbank-Server-Setup wie bei InfluxDB nötig. Offizielle Installationsanleitungen für alle
Plattformen (Linux-Binary, Docker, Kubernetes-Helm-Chart, …): siehe
[VictoriaMetrics-Dokumentation](https://docs.victoriametrics.com/victoriametrics/single-server-victoriametrics/).

### Per Docker

```bash
docker run -d --name victoriametrics \
  -p 8428:8428 \
  -v victoria-metrics-data:/victoria-metrics-data \
  victoriametrics/victoria-metrics:latest \
  --storageDataPath=/victoria-metrics-data \
  --retentionPeriod=100y
```

Danach ist VictoriaMetrics unter `http://<Docker-Host>:8428` erreichbar (Health-Check:
`http://<Docker-Host>:8428/health`, VMUI: `http://<Docker-Host>:8428/vmui/`). Offizielles
Docker-Image: [victoriametrics/victoria-metrics auf Docker Hub](https://hub.docker.com/r/victoriametrics/victoria-metrics/).
Für dauerhaften Betrieb empfiehlt sich ein Volume/Bind-Mount für `-storageDataPath` (siehe
oben) sowie – je nach Umgebung – ein `docker-compose.yml` mit `restart: unless-stopped`.

### Docker vom Adapter verwalten lassen

Der Adapter kann – wie der InfluxDB- und der SQL-Adapter – einen eigenen VictoriaMetrics-Container
starten und pflegen. Docker muss auf dem ioBroker-Rechner installiert sein und der Benutzer
`iobroker` muss es verwenden dürfen (ggf. `iob fix` ausführen).

1. In den Instanz-Einstellungen im Tab „Verbindung" **Selbst gehostetes VictoriaMetrics in Docker
   verwenden** aktivieren. Die Verbindungsfelder (Protokoll, Host, Port, Authentifizierung) werden
   dann ausgeblendet, weil der Adapter die Verbindung selbst einrichtet.
2. Bei Bedarf im Bereich **VictoriaMetrics Docker** Einstellungen anpassen und speichern. Der Adapter
   legt den Container an und startet ihn.

| Einstellung | Standard | Beschreibung |
|-------------|----------|--------------|
| Container auf IP starten | `127.0.0.1` | Der Container ist nur auf diesem Rechner erreichbar. Mit `0.0.0.0` oder der IP des Rechners ist VictoriaMetrics (VMUI, andere Werkzeuge) auch von anderen Computern erreichbar – **nur in einem vertrauenswürdigen Netz**, VictoriaMetrics hat hier keine Zugangsbeschränkung. |
| Port | `8428` | Port, unter dem der Container auf dem Rechner veröffentlicht wird |
| Aufbewahrungsdauer (Retention) | `100y` | Wird als `-retentionPeriod` übergeben. Eine reine Zahl bedeutet Monate, sonst eine Einheit `h`, `d`, `w` oder `y` anhängen (z. B. `12`, `90d`, `100y`). Eine Änderung erstellt den Container neu; die Daten bleiben erhalten. |
| Container stoppen, wenn die Instanz stoppt | aus | Ausgeschaltet lassen, wenn andere Werkzeuge dasselbe VictoriaMetrics nutzen |
| Docker-Image automatisch aktualisieren | an | Lädt beim Start des Adapters das neueste Image `victoriametrics/victoria-metrics` |

- Die Daten liegen im Docker-Volume `victoriametrics_data` (mit Instanz-Präfix, z. B.
  `iob_victoriametrics_0_victoriametrics_data`) und bleiben bei Updates und beim Neuerstellen des
  Containers erhalten. Das Volume ist in ioBroker-Backups enthalten.
- Docker ist **standardmäßig aus**; bei bestehenden Installationen wird nichts angelegt.
- Das Ausschalten der Option löscht weder den Container noch die Daten.
- Der Button „Verbindung testen" ist bei aktiviertem Docker ausgeblendet, da der Container vor dem
  ersten Start noch nicht existiert. Ob VictoriaMetrics erreichbar ist, zeigt der Datenpunkt
  `info.connection`.
- Der VMUI-Link in der Admin-Seitenleiste funktioniert auch mit der Docker-Option: Solange sie aktiv
  ist, gleicht der Adapter die (ausgeblendeten) Verbindungseinstellungen mit dem Container ab, daraus
  baut Admin den Link. Bei **Container auf IP starten** `0.0.0.0` wird der Hostname des ioBroker-Rechners
  verwendet. Eine Änderung startet die Instanz einmalig neu. Wenn Sie die Docker-Option später wieder
  ausschalten, bleiben diese Werte in den Verbindungseinstellungen stehen – tragen Sie dann Ihren
  eigenen Server ein.

### Ohne Docker

Statisch gelinktes Binary für die jeweilige Plattform von der
[GitHub-Releases-Seite](https://github.com/VictoriaMetrics/VictoriaMetrics/releases) laden,
entpacken und starten:

```bash
./victoria-metrics-prod --storageDataPath=/path/to/data --retentionPeriod=100y
```

Ausführliche Installationsanleitungen (inkl. systemd-Service, Kubernetes, Cluster-Setup) in der
[offiziellen Dokumentation](https://docs.victoriametrics.com/victoriametrics/single-server-victoriametrics/#how-to-start-victoriametrics).

## Konfiguration

### Tab "Verbindung"

| Feld | Beschreibung |
|------|--------------|
| Protokoll | `http` oder `https` |
| Host / IP-Adresse | Hostname/IP der VictoriaMetrics-Instanz, ohne Protokoll |
| Port | Standard: `8428` |
| Basic-Auth verwenden | Aktiviert Benutzername/Passwort (VictoriaMetrics `-httpAuth.*`) |
| Timeout (ms) | HTTP-Request-Timeout |

Über den Button **"Verbindung testen"** wird der `/health`-Endpunkt von VictoriaMetrics mit den
aktuell eingegebenen (noch nicht gespeicherten) Werten geprüft; bei Erfolg zeigt die Meldung
zusätzlich die aktuell konfigurierte Retention an.

Beim Start des Adapters wird zusätzlich die aktuell auf dem VM-Server konfigurierte Retention
geloggt (`VictoriaMetrics reachable at ... (Retention: 100y)`) – reines Anzeigen, siehe
[Retention](#retention) unten, warum sich das nicht über den Adapter ändern lässt.

In der linken Seitenleiste von ioBroker.admin erscheint außerdem ein **"VictoriaMetrics"**-Menüpunkt
(analog zu Node-RED/Zigbee2MQTT), der die VMUI (VictoriaMetrics' eigene Web-Oberfläche zum
Ausführen von PromQL-Abfragen, Graphen etc.) direkt unter `http://<Host>:<Port>/vmui/` einbettet.
**Achtung:** Läuft ioBroker.admin über HTTPS, aber VictoriaMetrics nur über HTTP, blockiert der
Browser das Einbetten (Mixed-Content-Schutz) – dann öffnet sich eine leere Seite. Abhilfe nur durch
VictoriaMetrics ebenfalls über HTTPS erreichbar zu machen, ein Workaround im Adapter ist nicht möglich.

![VictoriaMetrics-Sidebar-Tab mit eingebetteter VMUI](../../admin/victoriametrics_AdminTab.png)

### Tab "Schreibverhalten"

| Feld | Beschreibung |
|------|--------------|
| Schreibintervall (Sekunden) | Wie oft gepufferte Werte gesammelt geschrieben werden |
| Max. Puffergröße (Punkte) | Löst bei Erreichen einen sofortigen Schreibvorgang aus |

### Datenpunkte historisieren

Im Objektbaum bei jedem gewünschten Datenpunkt den Tab **"Historie"** öffnen, diesen Adapter
auswählen und über den Schalter **"Aktiviert"** einschalten.

| Feld | Beschreibung |
|------|--------------|
| Entprellzeit (ms, optional) | Protokolliert den Wert erst, wenn er für die angegebene Zeit unverändert bleibt (wartet auf einen "ruhigen" Zustand vor dem Schreiben) |
| Blockzeit (ms, optional) | Ignoriert neue Werte für die angegebene Zeit nach dem zuletzt geschriebenen Wert (Rate-Limit) |
| Ignoriere Werte kleiner/größer als (optional) | Schwellenwert-Filter, z. B. um offensichtliche Sensor-Ausreißer zu verwerfen |
| Ignoriere Nullwerte (0) | Überspringt Werte, die exakt 0 sind |
| Metrik-Name (optional) | Überschreibt die automatisch aus der Objekt-ID abgeleitete Metrik (`__name__`), siehe unten |
| Runden auf Nachkommastellen (optional) | Rundet den Wert vor dem Schreiben; leer lassen für keine Rundung |
| Minimale Änderung (optional) | Werte, die sich vom zuletzt geschriebenen Wert um weniger als diesen Betrag unterscheiden, werden nicht geschrieben; leer lassen für keine Filterung |
| Nur Änderungen aufzeichnen | Schreibt einen Wert nur, wenn er sich vom zuletzt geschriebenen Wert unterscheidet |
| Relog-Intervall (ms, optional) | Nur bei aktiviertem "Nur Änderungen aufzeichnen": schreibt einen unveränderten Wert spätestens nach dieser Zeit erneut, damit im Chart keine Lücken entstehen |

Entprellzeit und Blockzeit sind kombinierbar mit den übrigen Filtern: Entprellzeit
verzögert das Schreiben, bis der Wert eine Zeit lang stabil war; Blockzeit begrenzt,
wie oft ein Datenpunkt maximal geschrieben wird, unabhängig davon, ob er sich ändert.
"Nur Änderungen aufzeichnen" ist unabhängig von "Minimale Änderung" nutzbar: Erstere schreibt
nur bei einer *exakten* Wertänderung (mit optionalem periodischem Relog), Letztere filtert
Änderungen unterhalb eines *Schwellenwerts*.

### Tab "Standardwerte"

Dieselben Felder (außer Metrik-Name) lassen sich auch **instanzweit** setzen, im Instanz-Konfig-Tab
"Standardwerte". Sie gelten für alle Datenpunkte, die im Historie-Tab kein eigenes Feld gesetzt
haben – so muss nicht jeder einzelne Datenpunkt konfiguriert werden. Ein Datenpunkt-eigener Wert
überschreibt immer den instanzweiten Standard.

## Metrik-Namensbildung

Der Prometheus-Metrikname (`__name__`) wird wie folgt ermittelt:

1. Ist im Historie-Tab ein **Metrik-Name** (`aliasId`) gesetzt, wird dieser verwendet.
2. Andernfalls wird die **ioBroker-Objekt-ID** verwendet (nicht der Objektname, da dieser sich
   unbemerkt ändern und die Zeitreihe stillschweigend spalten könnte).

Der gewählte Name wird anschließend normalisiert: kleingeschrieben, `.` wird zu `_`, jede Folge
ungültiger Zeichen wird zu einem einzelnen `_` zusammengefasst, führende/trailing `_` entfernt,
und falls das Ergebnis mit einer Ziffer beginnt, wird ein `_` vorangestellt.

Beispiel: `javascript.0.Room Temperature` → `javascript_0_room_temperature`. Für einen
kurzen, sprechenden Namen wie `room_temperature` das Feld **Metrik-Name** verwenden.

## Datentyp-Behandlung

VictoriaMetrics-Metriken sind grundsätzlich numerisch:

- **Zahlen** werden unverändert geschrieben.
- **Booleans** werden zu `0.0`/`1.0` konvertiert.
- **Strings** werden als Zahl geparst (z.B. `"21.5"` → `21.5`); nicht parsbare Strings werden mit
  einer Warnung im Log übersprungen (kein Schreiben eines String-Labels, um eine
  Kardinalitätsexplosion zu vermeiden).

Zusätzlich wird automatisch ein Label `unit` gesetzt, sofern das ioBroker-Objekt eine Einheit
(`common.unit`) definiert hat.

## Verbindungsabbruch & Datenverlustschutz

Werte werden zunächst in einem Puffer gesammelt und im konfigurierten Schreibintervall (bzw. bei
Erreichen der maximalen Puffergröße) gesammelt an VictoriaMetrics geschrieben.

Schlägt ein Schreibvorgang fehl, bleiben die Werte im Puffer und werden bei jedem Schreibintervall erneut versucht:
- Solange VictoriaMetrics nicht erreichbar ist oder selbst ausfällt (Netzwerkfehler, Timeout, HTTP 5xx, 408,
  429), bleiben **alle** Werte erhalten, bis es wieder läuft – egal wie lange das dauert. Erst oberhalb von
  `200000` gepufferten Punkten werden die ältesten verworfen (mit Warnung), damit der Speicher nicht unbegrenzt
  wächst. Der Fehler wird einmal als Warnung geloggt, die Wiederholungen als Debug, und eine Info-Zeile meldet,
  wenn das Schreiben wieder klappt.
- Lehnt VictoriaMetrics die Daten **ab** (HTTP 4xx), hilft Warten nicht: ein Punkt, der `10`-mal fehlschlug,
  wird verworfen, damit ein fehlerhafter Wert die anderen nicht blockiert.
- Die Einstellung „Max. Puffergröße“ löst nur dann sofort einen Schreibvorgang aus, solange das Schreiben
  funktioniert; bei einer Störung wiederholt nur das Schreibintervall.

Zusätzlich wird der Puffer beim sauberen Beenden des Adapters sowie (gedrosselt auf max. einmal
pro Minute) nach fehlgeschlagenen Schreibversuchen persistiert, sodass auch ein harter Absturz
(z.B. Container-Neustart) im normalen Rahmen keine Daten verliert.

## Lesepfad

Der Adapter beantwortet `getHistory()`-Anfragen (das, was vis-Chart-Widgets aufrufen), indem
er Datenpunkte der angefragten Metrik aus VictoriaMetrics liest und sie an die geteilte
[`@iobroker/aggregate`](https://github.com/ioBroker/aggregate)-Bibliothek übergibt – dieselbe
Bibliothek, die `iobroker.influxdb`, `iobroker.sql` und `iobroker.history` für
Bucket-Aggregation (Durchschnitt/Min/Max/Summe/Anzahl/Perzentil/...), Lücken-Behandlung und
Rand-Interpolation verwenden. Dadurch funktionieren grundsätzlich alle Standard-Aggregationstypen,
ohne dass dieser Adapter die Bucket-Logik selbst nachbauen musste.

**Eigene Intervalle:** Die Option `intervalBorders` von `@iobroker/aggregate` (z. B. Kalendertage, die beim
Wechsel der Sommerzeit 23 oder 25 Stunden lang sind) wird unterstützt. Der Lesezeitraum ergibt sich aus den
Grenzen und es wird der Rohdaten-Pfad verwendet, da das Pushdown nur mit einem festen Step arbeitet.

**Serverseitiges Pushdown:** für die Aggregationsmethoden `average`, `min`, `max`, `total` und
`count` mit bekanntem Zeit-`step` rechnet VictoriaMetrics selbst per PromQL (`avg_over_time`,
`min_over_time`, `max_over_time`, `sum_over_time`, `count_over_time`) – der Adapter überträgt
dann nur die fertigen Bucket-Werte statt aller Rohpunkte. Für `onchange`/`none`/`minmax` sowie
`percentile`/`quantile`/`integral` (kein direktes PromQL-Äquivalent) und immer dann, wenn das
Pushdown fehlschlägt, wird transparent auf den Rohdaten-Pfad (`/api/v1/export` + JS-seitige
Aggregation) zurückgefallen.

**`id: '*'`:** liefert die letzten Rohwerte über alle *aktuell in Admin aktivierten*
Datenpunkte hinweg (nicht verwaiste Metriken zwischenzeitlich deaktivierter Datenpunkte),
jeweils mit `id`-Feld pro Punkt. Aggregation wird hierfür nicht unterstützt (ergibt über
verschiedene Metriken hinweg keinen Sinn) – es werden immer Rohwerte zurückgegeben.

**Weitere bekannte Einschränkungen:**
- Antworten enthalten kein `ack`/`q`/`from` – der Adapter speichert diese Felder gar nicht erst
  in VictoriaMetrics
- Kein Vorab-Flush noch nicht geschriebener, gepufferter Werte vor einer Abfrage (anders als
  `iobroker.influxdb`) – ein `getHistory()`-Aufruf direkt nach einer Zustandsänderung sieht den
  neuesten Wert ggf. erst nach dem nächsten Schreibintervall

### Zugriff aus dem JavaScript-Adapter

```javascript
// Letzte 50 Rohwerte
sendTo('victoriametrics.0', 'getHistory', {
    id: 'javascript.0.exampleValue',
    options: {
        end: Date.now(),
        count: 50,
        aggregate: 'onchange',
    }
}, function (result) {
    for (var i = 0; i < result.result.length; i++) {
        console.log(result.result[i].ts + ' ' + result.result[i].val);
    }
});

// Stundenmittelwert der letzten 24h
var end = Date.now();
sendTo('victoriametrics.0', 'getHistory', {
    id: 'javascript.0.exampleValue',
    options: {
        start: end - 24 * 3600000,
        end: end,
        aggregate: 'average',
        step: 3600000,
    }
}, function (result) {
    console.log(JSON.stringify(result.result));
});

// Letzte 20 Rohwerte über alle aktivierten Datenpunkte hinweg
sendTo('victoriametrics.0', 'getHistory', {
    id: '*',
    options: {
        end: Date.now(),
        count: 20,
        addId: true,
    }
}, function (result) {
    for (var i = 0; i < result.result.length; i++) {
        console.log(result.result[i].id + ' ' + result.result[i].val);
    }
});
```

Unterstützte `options`-Felder und `aggregate`-Werte entsprechen dem ioBroker-Standard (siehe
[`iobroker.history`-Dokumentation](https://github.com/ioBroker/ioBroker.history#access-values-from-javascript-adapter)
für die vollständige Referenz) – mit den oben genannten Einschränkungen.

## Datenmanagement / Skript-Schnittstellen

Der Adapter beantwortet zusätzlich drei weitere ioBroker-Message-Kommandos (`sendTo`), z.B. für
Skripte oder Migrationswerkzeuge:

### features

Capability-Discovery:

```javascript
sendTo('victoriametrics.0', 'features', {}, function (result) {
    console.log(JSON.stringify(result.supportedFeatures)); // ['storeState', 'deleteAll']
});
```

### aggregate

Eine Zahl für einen Zeitraum statt einer Liste (der Standardbefehl `history.aggregate` des gemeinsamen Katalogs, gleich in den Adaptern history, sql und influxdb). `fn` ist eines von `min`, `max`, `avg`, `sum`, `count`, `delta`, `first`, `last`, `integral`, `duration`.

```js
// Wie viele Wh hat der Datenpunkt in den letzten 24 h verbraucht?
sendTo('victoriametrics.0', 'aggregate', {
    id: 'javascript.0.power', start: Date.now() - 24 * 3600 * 1000, fn: 'integral',
}, result => console.log(JSON.stringify(result))); // {value: 1234.5, unit: 'Wh', count: 4310}

// Wie lange war die Heizung heute an (Zustand = 1), in Sekunden?
sendTo('victoriametrics.0', 'aggregate', {
    id: 'javascript.0.heating', start: new Date().setHours(0, 0, 0, 0), fn: 'duration', value: 1,
}, result => console.log(result.value));
```

`end` ist standardmäßig jetzt. `count` ist die Zahl der gespeicherten Werte im Zeitraum (höchstens 50000, sonst lautet die Antwort `{error, reason: 'TOO_MANY_VALUES'}`). Mit `value` liefert `count`, wie oft der Datenpunkt diesen Wert angenommen hat. `integral` ist Wert × Stunden (W → Wh), `duration` ist in Sekunden, `delta` berücksichtigt Zähler-Resets.

### lastChange

Wann hat sich der Datenpunkt zuletzt geändert (auf `value`)? Antwort: `{ts, val}` oder `{error, reason: 'NOT_FOUND'}`.

```js
sendTo('victoriametrics.0', 'lastChange', { id: 'javascript.0.window', value: true },
    result => console.log(new Date(result.ts).toString()));
```

`before` beschränkt auf Werte vor diesem Zeitpunkt. Durchsucht werden nur die neuesten 10000 gespeicherten Werte; hatte der Datenpunkt den Wert schon länger, enthält die Antwort `limited: true`.

### help

`sendTo('victoriametrics.0', 'help', {}, result => …)` antwortet `{help, commands}`: eine Beschreibung aller Nachrichten für KI-Agenten und Skript-Autoren.

### storeState

Schreibt einen oder mehrere historische Punkte, z.B. um alte Historie aus einer anderen Quelle
(z.B. InfluxDB) nachträglich zu importieren:

```javascript
sendTo('victoriametrics.0', 'storeState', {
    id: 'javascript.0.exampleValue',
    state: { ts: 1690000000000, val: 512.3 },
    rules: true, // Rundung + Schwellenwert-/Nullwert-Filter anwenden (siehe unten)
}, result => console.log(JSON.stringify(result)));

// auch als Batch für dieselbe id:
sendTo('victoriametrics.0', 'storeState', {
    id: 'javascript.0.exampleValue',
    state: [
        { ts: 1690000000000, val: 512.3 },
        { ts: 1690000060000, val: 498.1 },
    ],
}, result => console.log(JSON.stringify(result)));

// oder als Array mehrerer ids:
sendTo('victoriametrics.0', 'storeState', [
    { id: 'javascript.0.a', state: { ts: 1690000000000, val: 1 } },
    { id: 'javascript.0.b', state: { ts: 1690000000000, val: 2 } },
], result => console.log(JSON.stringify(result)));
```

`rules: true` wendet Rundung und Schwellenwert-/Nullwert-Filter an (Werte-Validität, sinnvoll
auch für Importe); Entprellzeit/Blockzeit/Minimale Änderung werden **immer** ignoriert, da diese
auf Live-Zustandsänderungen ausgelegt sind und für rückdatierte Bulk-Importe keinen Sinn ergeben.
Erfordert nicht, dass der Datenpunkt aktuell für Live-Historisierung aktiviert ist. Bei
Teilfehlern liefert die Antwort `{error, errors: [...], successCount}`, bei vollem Erfolg
`{success: true, successCount}`.

### deleteAll

Löscht die komplette in VictoriaMetrics gespeicherte Historie eines Datenpunkts:

```javascript
sendTo('victoriametrics.0', 'deleteAll', { id: 'javascript.0.exampleValue' },
    result => console.log(JSON.stringify(result)));

// auch als Array mehrerer ids:
sendTo('victoriametrics.0', 'deleteAll', [
    { id: 'javascript.0.a' },
    { id: 'javascript.0.b' },
], result => console.log(JSON.stringify(result)));
```

**Bewusst nicht implementiert:** `delete`/`deleteRange`/`update` (Einzelpunkt-Löschung/-Bearbeitung,
wie es das influxdb-Admin-UI per Klick auf einen Chart-Punkt anbietet). VictoriaMetrics kann
technisch keine einzelnen Datenpunkte löschen oder bearbeiten – nur ganze Zeitreihen per
Label-Match, da die Speicherung auf unveränderlichen, zeitsortierten Blöcken beruht (wie bei
Prometheus). Ein Löschen "einzelner Punkte" würde in Wirklichkeit die komplette Zeitreihe löschen –
das wäre überraschend und gefährlich, deshalb absichtlich weggelassen.

## Retention

VictoriaMetrics' Retention ist ein **serverseitiges Start-Flag** (`-retentionPeriod`) des
VM-Prozesses selbst, nicht per HTTP-API zur Laufzeit änderbar (anders als z.B. InfluxDB, wo der
Adapter per `ALTER RETENTION POLICY` aktiv einen Wert setzen kann). Dieser Adapter zeigt die
aktuell konfigurierte Retention deshalb nur lesend an – zum Ändern muss VM mit einem anderen
`-retentionPeriod`-Wert neu gestartet werden (eigenes Docker: den `--retentionPeriod=...`-Parameter
im `docker run`/`docker-compose.yml` ändern und den Container neu erstellen; mit der
[Docker-Option des Adapters](#docker-vom-adapter-verwalten-lassen): das Feld **Aufbewahrungsdauer
(Retention)** ändern).

Sichtbar ist die aktuelle Retention an drei Stellen (alle read-only, beim Adapterstart einmalig
vom `/flags`-Endpunkt gelesen):
- Datenpunkt **`<instance>.info.retention`** (String, z.B. `"100y"`) – für Skripte/VIS
- Log-Eintrag beim Start (`VictoriaMetrics reachable at ... (Retention: 100y)`)
- Erfolgs-Meldung des Buttons **"Verbindung testen"** im Tab "Verbindung"

**Details:**
- **Standard-Retention**, falls `-retentionPeriod` nicht gesetzt ist: **1 Monat (31 Tage)**.
- **Minimum**: 24h/1 Tag. VictoriaMetrics unterstützt keine "unbegrenzte" Retention im engeren
  Sinne, aber beliebig hohe Werte sind möglich, z.B. `-retentionPeriod=100y`.
- Daten werden **pro Monats-Partition** gelöscht, jeweils am ersten Tag des neuen Monats – nicht
  sofort beim Erreichen der Grenze. Der maximale Plattenplatzverbrauch liegt daher bei
  `retentionPeriod + 1 Monat`.
- Eine bestehende Retention kann jederzeit **verlängert** werden, ohne Daten zu verlieren. Wird
  sie **verkürzt**, werden Daten außerhalb der neuen Grenze beim nächsten Monatswechsel gelöscht.
- Ausführliche Details: [VictoriaMetrics-Dokumentation, Abschnitt "Retention"](https://docs.victoriametrics.com/victoriametrics/single-server-victoriametrics/#retention).

## Sonstige bekannte Einschränkungen

- Kein Multi-Cluster-Support (vminsert/vmselect) – nur ein Single-Node-Ziel.
- Freie, pro Datenpunkt konfigurierbare Zusatz-Labels (über `unit` hinaus) sind nicht
  implementiert.
