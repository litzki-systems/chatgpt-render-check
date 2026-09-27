# Zahlenblatt — Render-Befunde dieses Repos

Belegblatt für einen Newsletter-Text. Kein Textentwurf, keine Formulierungen —
nur Zahlen mit Herkunft, Stichprobe, Rechenweg und Nachrechenbefehl.

**Umfang:** ausschließlich die Render-Simulation dieses Repos. Zahlen aus
anderen Messsystemen sind hier bewusst nicht enthalten.

| Kürzel | Datensatz | Stand |
|---|---|---|
| **RC** | Repo `chatgpt-render-check` | HEAD `124e84c`, 2026-09-11; Benchmark-Artefakte `a6f18c9` / `77dfcda`, 2026-09-09 |

Zwei Vorbemerkungen, die jede Zahl unten mittragen muss:

1. **RC ist eine Simulation.** Der Renderer ist aus einer Sekundärquelle
   (Metehan Yesilyurt / Peec AI, LinkedIn, 2026-09-07 und 2026-09-09)
   rekonstruiert, nicht aus einer ChatGPT-Spezifikation. `renderer_is_simulation: true`
   steht im Header jedes Artefakts. Jede Zahl unten ist eine Aussage über
   *dieses* Nachbau-Modell, nicht über ChatGPT.
2. **Eine Domainliste, zwei Abrufzeitpunkte.** Tranco-Snapshot `74V6X`
   (generiert 2026-09-06), abgerufen am 2026-09-07 (`stock`-Benchmark,
   GitHub-Actions-Run `34161247425`) und am 2026-09-09 (Lückenschluss +
   `page_contents`). Zahlen aus beiden Läufen sind unten getrennt
   gekennzeichnet und **nicht** untereinander verrechnet.

---

## 1. Boundary Shift: 365 von 502 Domains (72,7 %)

| | |
|---|---|
| **Wert** | 365 / 502 = **72,7 %** der erfolgreich gerenderten Domains verschieben mindestens eine **innere** Chunk-Grenze zwischen `stock` und `page_contents` |
| **Rohdaten** | `benchmark/full-comparison.jsonl` (502 Zeilen, je eine Domain) |
| **Commit / Datum** | `a6f18c9`, 2026-09-09; Definition korrigiert 2026-09-27; Fetch-Zeitstempel im Header von `benchmark/page-contents-benchmark.jsonl`: `2026-09-09T18:39:32Z` |
| **Stichprobe** | n = 502 (von 1000 Tranco-74V6X-Domains; 498 dauerhaft nicht abrufbar) |
| **Rechenweg** | Anteil der Zeilen mit `category == "boundary_shift"`, d. h. `boundaries_markdown.slice(0,-1)` von `stock` ≠ das von `page_contents` (kumulierte Wort-Offsets **ohne** den letzten Eintrag, elementweise verglichen). |
| **Nachrechnen** | `python3 -c "import json;r=[json.loads(l) for l in open('benchmark/full-comparison.jsonl')];b=sum(1 for x in r if x['category']=='boundary_shift');print(b,len(r),round(100*b/len(r),2))"` |

**Korrigiert am 2026-09-27 (vorher 438 / 502 / 87,2 %):** der letzte Eintrag von
`boundaries_*` ist die **Gesamtwortzahl** der Seite, keine Grenze zwischen zwei
Chunks (`cumulativeWordOffsets`, `benchmark/01-fetch-remaining.mjs:51`; von
`02-build-full-benchmark.mjs:89` selbst als `total_words_markdown` verwendet).
Der Vergleich der vollen Arrays zählte deshalb eine reine Wortzahl-Änderung als
Grenzverschiebung — auch auf Seiten mit nur einem Chunk, wo es überhaupt keine
innere Grenze gibt. 65 der 438 waren beidseitig einchunkig. 73 Zeilen wechseln
nach `cosmetic` und werden als `total_words_shift_only` getrennt gezählt. Siehe W3.

**Nebenbefund (ebenfalls korrigiert):** `boundary_shift_markdown` und
`boundary_shift_plain` weichen jetzt in **5 von 502** Zeilen voneinander ab
(`qq.com`, `snapchat.com`, `vercel.app` nur markdown; `achmea.nl`,
`mobolize.com` nur plain) — vorher in keiner. Die Zahl hängt also schwach am
Wortzählmodus; der alte Befund „hängt nicht am Wortzählmodus" galt nur, weil die
Gesamtwortzahl beide Arrays gleichzeitig kippte.
Nachrechnen: `python3 -c "import json;r=[json.loads(l) for l in open('benchmark/full-comparison.jsonl')];print(sum(1 for x in r if x['boundary_shift_markdown']!=x['boundary_shift_plain']))"` → `5`.

## 1b. Die tragfähigste Fassung: 96,5 % / 97,1 % unter mehrchunkigen Seiten

| | |
|---|---|
| **Wert** | Unter Domains mit > 1 Chunk in mindestens einer Darstellung: `markdown` **363 / 376 = 96,5 %**, `plain` **362 / 373 = 97,1 %** |
| **Rohdaten** | `benchmark/full-comparison.jsonl`, Felder `stock_chunks`, `page_contents_chunks`, `stock_chunks_plain`, `page_contents_chunks_plain`, `boundary_shift_markdown`, `boundary_shift_plain` |
| **Commit / Datum** | 2026-09-27 |
| **Stichprobe** | n = 376 (markdown) bzw. 373 (plain) |
| **Rechenweg** | Nenner = mindestens eine Darstellung > 1 Chunk; Zähler = innere Grenzen abweichend im jeweiligen Zählmodus. Für die volle ok-Population und die nicht-leere Kohorte identisch, weil ein Null-Chunk-Rendering nie mehrchunkig ist. |
| **Nachrechnen** | `node benchmark/03-full-width-diff.mjs 2>/dev/null \| python3 -c "import json,sys;print(json.load(sys.stdin)['inner_shift_among_multi_chunk'])"` |

**Warum diese Zahl statt 72,7 %:** eine Seite, die in einen einzigen Chunk
passt, kann den Effekt gar nicht zeigen — 22,4 % der Seiten bleiben unter 170
Wörtern (Abschnitt 9). Die unbedingte Quote mischt also zwei verschiedene
Dinge. Bedingt formuliert ist die Aussage stärker als die alten 92 %: *sobald
eine Seite überhaupt gechunkt wird, sind sich die beiden Darstellungen fast nie
einig, wo geschnitten wird.*

## 2. Die Quote ist eine Untergrenze: bereinigt 76,8 %

| | |
|---|---|
| **Wert** | 365 / 475 = **76,8 %** nach Ausschluss von 27 Leer-Renderings (`multi_chunk_reassignment` deckungsgleich: 365 / 475) |
| **Rohdaten** | `benchmark/full-scan-cache.jsonl` + `benchmark/full-comparison.jsonl` |
| **Commit / Datum** | `a6f18c9`, 2026-09-09; Kohorte im Auswertungsskript ergänzt 2026-09-26; Grenzdefinition korrigiert 2026-09-27 |
| **Stichprobe** | n = 475 |
| **Rechenweg** | 27 der 502 Domains haben in **beiden** Modi `total_chunks == 0` und `char_length == 1` — faktisch leer (`dzen.ru`, `tiktok.com`, `roblox.com`, `spotify.com`, `msn.com`, `yandex.ru` u. a.), rutschen aber durch den Filter `char_length > 0`. Alle 27 zählen als „identical" und drücken die Quote. Ohne sie: 365 Boundary Shifts auf 475 Domains (vor der Korrektur der Grenzdefinition vom 2026-09-27: 438). **Nicht** ausgeschlossen werden die zwei Domains, die nur in *einem* Modus leer rendern — `agoda.com` (stock 1 Zeichen / 0 Chunks, `page_contents` 249 Zeichen / 1 Chunk) und `youku.com` (umgekehrt) —, denn dass ein Modus Text erzeugt und der andere nicht, ist ein Befund und keine fehlende Messung. |
| **Nachrechnen** | `node benchmark/03-full-width-diff.mjs 2>/dev/null \| python3 -c "import json,sys;r=json.load(sys.stdin);print(r['overall']);print(r['non_empty_cohort'])"` |

**Bestätigt:** ja. Gleichzeitig ein **Widerspruch im Repo** — siehe W1.
Für einen Text: 72,7 % ist die konservative Zahl über die volle ok-Population,
76,8 % die über die nicht-leere Kohorte, 96,5 % / 97,1 % die bedingte Fassung
aus Abschnitt 1b. Nicht mehrere gleichzeitig behaupten; die alten 87 % / 92 %
nicht mehr verwenden.

## 3. Inhalt wandert wirklich zwischen Chunks: 365 von 502 (72,7 %)

| | |
|---|---|
| **Wert** | 365 / 502 = **72,7 %** mit `multi_chunk_reassignment` (bereinigte Kohorte: 365 / 475 = 76,8 %) |
| **Rohdaten** | `benchmark/full-comparison.jsonl`, Feld `multi_chunk_reassignment` |
| **Commit / Datum** | `a6f18c9`, 2026-09-09; korrigiert 2026-09-27 |
| **Stichprobe** | n = 502 |
| **Rechenweg** | Boundary Shift **und** mindestens einer der beiden Modi erzeugt > 1 Chunk. |
| **Nachrechnen** | `python3 -c "import json;r=[json.loads(l) for l in open('benchmark/full-comparison.jsonl')];m=sum(1 for x in r if x['multi_chunk_reassignment']);print(m,len(r),round(100*m/len(r),1))"` |

**Korrigiert am 2026-09-27 (vorher 371 / 73,9 % bzw. 78,1 %):** seit die
Grenzdefinition nur innere Grenzen vergleicht, ist dieser Wert **per
Konstruktion identisch mit Abschnitt 1** — eine innere Grenze setzt mehr als
einen Chunk voraus, die Zusatzbedingung ist wirkungslos. Das Feld bleibt aus
Schema-Gründen erhalten, und `03-full-width-diff.mjs` prüft die Gleichheit mit
einem `throw`, damit die alte Vermischung nicht unbemerkt zurückkehrt. Als
eigenständige Zahl ist Abschnitt 3 damit **entfallen**; zitiert wird
Abschnitt 1 oder 1b.

## 4. Der Prädiktor ist binär, nicht graduell

| | |
|---|---|
| **Wert** | 0 Links: **0 / 50 = 0 %** innere Grenzverschiebung. Mehr als 0 Links im untersten Dichte-Quartil: **60 / 75 = 80,0 %** |
| **Rohdaten** | `benchmark/full-comparison.jsonl`, Felder `link_count`, `link_density`, `category` |
| **Commit / Datum** | `a6f18c9`, 2026-09-09; korrigiert 2026-09-27 |
| **Stichprobe** | Q1 = 125 Domains (`link_density` ≤ 0,0051607), davon 50 mit exakt 0 Links, 75 mit > 0 |
| **Rechenweg** | Nach `link_density` sortieren, Q1 = erste `floor(502/4) = 125` Zeilen, dann bei genau 0 Links splitten. `link_density` = `<a href>`-Anzahl / Zeichenlänge des `stock`-Renderings. |
| **Nachrechnen** | `python3 -c "import json;r=sorted([json.loads(l) for l in open('benchmark/full-comparison.jsonl')],key=lambda x:x['link_density'])[:125];z=[x for x in r if x['link_count']==0];n=[x for x in r if x['link_count']>0];f=lambda g:sum(1 for x in g if x['category']=='boundary_shift');print(len(z),f(z),len(n),f(n))"` |

**Zweimal korrigiert.** Erst 2026-09-26: die Doku nannte „74 | 73 (99 %)",
tatsächlich 75 Domains (W2). Dann 2026-09-27 mit der Grenzdefinition: aus
`7 / 50 = 14 %` und `73 / 75 = 97,3 %` werden **0 / 50 = 0 %** und
**60 / 75 = 80,0 %**. Alle 7 linklosen Fälle waren Gesamtwortzahl-Effekte, 13
der 73 mit Links ebenfalls. Die Aussage „ein einziger Link genügt" wird dadurch
**schärfer, nicht schwächer**: ohne Links keine einzige innere Verschiebung, mit
einem Link 80 % am untersten Rand der Dichte. In einem Text: **0 % vs. 80 %**.

## 5. Die Modi und was sie unterscheidet

| | |
|---|---|
| **Wert** | 3 Modi: `stock`, `snippet`, `page_contents`. Fingerprint-Konformität gegen die eigene Transkription der Sekundärquelle: `snippet` **8/8**, `page_contents` **8/8**, `stock` **4/8** |
| **Rohdaten / Code** | `lib/render.mjs` (Zeile 99: `RENDER_MODES`), `scripts/html2text_render.py` (Zeile 72 f.), Fixture `experiments/fixtures/fingerprint-conformance.html` |
| **Commit / Datum** | Modi seit `62014aa`; Conformance-Runner seit `47db2ce`, 2026-09-08 |
| **Stichprobe** | 1 synthetische Fixture, 8 Merkmale (Bullet, Rule, Tabellentrenner, Heading, Italic, Image, Form-Input/Button, Link) |
| **Rechenweg** | `stock` = html2text-Defaults. `snippet` = Sekundärquellen-Fingerprint: `<nav>/<header>/<footer>/<aside>` entfernt, Sternchen-Emphase, Links → `【n†text】`, Bilder → `Image: <alt>`, Formularfelder → `[Input: …]` / `[Button: …]`. `page_contents` = `snippet` **minus** die `【n†…】`-Hülle, Ankertext bleibt Klartext. Konformität = Anteil der 8 Merkmale, die im gerenderten Output auftauchen. |
| **Nachrechnen** | `node bin/chatgpt-render-fingerprint-conformance.mjs experiments/fixtures/fingerprint-conformance.html` |

**Bestätigt:** ja. **Wichtige Einschränkung, die das Skript selbst ausgibt:**
gemessen wird Übereinstimmung mit der *eigenen Transkription* der
Sekundärquelle, nicht mit echtem ChatGPT-Output. Es wurde nie ein realer
ChatGPT-Render verglichen (Lücke L3).

## 6. Warum sich Grenzen überhaupt verschieben: die Hülle kostet Zeichen, aber Wörter nur asymmetrisch

| | |
|---|---|
| **Wert** | Zeichen gesamt: `stock` 8.979.505 → `page_contents` 3.741.188 = **−58,3 %**. Wörter gesamt nur **−4,5 %** (529.549 → 505.769). Dabei hat `page_contents` bei **244** Domains *mehr* Wörter, bei **189** *weniger*, bei 40 gleich viele. |
| **Rohdaten** | `benchmark/full-scan-cache.jsonl`, Felder `stock.char_length`, `page_contents.char_length`, `*.boundaries_markdown[-1]` (= Gesamtwortzahl) |
| **Commit / Datum** | `a6f18c9`, 2026-09-09 |
| **Stichprobe** | Zeichen n = 502; Wörter n = 473 (29 Zeilen ohne Boundary-Array ausgeschlossen) |
| **Rechenweg** | Summen über alle `ok`-Zeilen; letzter Eintrag von `boundaries_markdown` ist die kumulierte Gesamtwortzahl. |
| **Nachrechnen** | `python3 -c "import json;r=[json.loads(l) for l in open('benchmark/full-scan-cache.jsonl') if json.loads(l)['status']=='ok'];o=[x for x in r if x['stock']['char_length']>0];sc=sum(x['stock']['char_length'] for x in o);pc=sum(x['page_contents']['char_length'] for x in o);u=[x for x in o if x['stock']['boundaries_markdown'] and x['page_contents']['boundaries_markdown']];sw=sum(x['stock']['boundaries_markdown'][-1] for x in u);pw=sum(x['page_contents']['boundaries_markdown'][-1] for x in u);print(len(o),sc,pc,round(100*(pc-sc)/sc,1),len(u),sw,pw,round(100*(pw-sw)/sw,1))"` |

**Bestätigt:** ja. Das ist der Mechanismus hinter Zahl 1: die Wortzahl bleibt im
Mittel fast gleich, geht aber pro Domain in **beide** Richtungen — und genau
dadurch wandern die 170-Wort-Grenzen.

**Achtung, Präzisierung gegen die Doku:** `docs/findings-for-metehan.md`,
Abschnitt 3, sagt, das Entfernen der Ankerhülle ändere „character count but
not word count". Das ist als *Aussage über die Hülle allein* korrekt und per
Test abgesichert (`tests/render.test.mjs`, 40-Link-Fixture). Es gilt **nicht**
für den Vergleich `stock` ↔ `page_contents` insgesamt — dort entfällt
zusätzlich die Markdown-Linksyntax `[text](url)`, und dadurch ändert sich die
Wortzahl bei 433 von 473 Domains. Beim Schreiben nicht verwechseln.

## 7. Der Renderer bekommt ~2 % des HTML als Text zu sehen

| | |
|---|---|
| **Wert** | Median HTML einer Top-1000-Startseite: **213.830 Zeichen**. Davon bleiben als gerenderter Text (Median-Anteil): `stock` **4,83 %**, `page_contents` **2,20 %**. Über die Gesamtsumme: 195,4 Mio. HTML-Zeichen → 3,74 Mio. `page_contents`-Zeichen = **1,91 %** |
| **Rohdaten** | `benchmark/full-scan-cache.jsonl`, Felder `html_char_length`, `stock.char_length`, `page_contents.char_length` |
| **Commit / Datum** | `a6f18c9`, 2026-09-09 |
| **Stichprobe** | n = 502 |
| **Rechenweg** | Pro Domain Quotient Textzeichen / HTML-Zeichen, davon der Median; separat die Summenquote. |
| **Nachrechnen** | `python3 -c "import json,statistics;o=[json.loads(l) for l in open('benchmark/full-scan-cache.jsonl')];o=[x for x in o if x['status']=='ok' and x['stock']['char_length']>0];print(statistics.median(x['html_char_length'] for x in o),round(100*statistics.median(x['stock']['char_length']/x['html_char_length'] for x in o),2),round(100*statistics.median(x['page_contents']['char_length']/x['html_char_length'] for x in o),2),round(100*sum(x['page_contents']['char_length'] for x in o)/sum(x['html_char_length'] for x in o),2))"` |

**Bestätigt:** ja. Vorsicht bei der Formulierung: das ist der Anteil, den
**dieser** Renderer erzeugt, nicht ein gemessener ChatGPT-Wert. „Von 100
Zeichen Auslieferung kommen rund 2 als Text an" ist über die Simulation
belegt, über ChatGPT nicht.

## 8. Normalisierung: ein Beispiel reproduziert, eines nicht

| | |
|---|---|
| **Wert** | Web-Beispiel: reproduziert bis **1,8 × 10⁻⁷** (Lesart B), Multiplikator `1,001616105316`. News-Beispiel: **nicht** reproduziert, Abweichungen **5,0 × 10⁻⁶** und **5,2 × 10⁻⁵** gegen ein Rundungsbudget von ~1,0 × 10⁻⁶ (Faktor 5 bzw. 52 darüber) |
| **Rohdaten / Code** | `lib/normalize-scores.mjs`, `docs/score-normalization.md`, `tests/normalize-scores.test.mjs` |
| **Commit / Datum** | `62014aa`, 2026-09-09 |
| **Stichprobe** | **2 Beispiele mit je 3 Chunks** aus der Sekundärquelle. Keine eigenen Messdaten. |
| **Rechenweg** | Beschriebene Transformation `scaled_i = raw_i × target / max(raw)`, `target` = 1,0 (Web) bzw. 0,5 (News). Abweichung = max. Differenz zu den zitierten Werten; Rundungsbudget aus den 6 zitierten Dezimalstellen (± 5 × 10⁻⁷ auf Zähler, Nenner und Ausgabe). |
| **Nachrechnen** | `npm test` (die Suite behauptet die Nicht-Reproduktion explizit) und `node -e "import('./lib/normalize-scores.mjs').then(m=>console.log(m.normalizeChunkScores([0.9816903471946716,0.9936593174934387,0.9983865022659302],{resultType:'web'})))"` → `multiplier 1.0016161053163357`, `scores [0.9832768…, 0.9952651…, 1]`, `targetConfirmed: true` |

**Bestätigt:** ja, beide Richtungen. Die „Drift in der sechsten Dezimalstelle",
die die Quelle als ungelöst beschreibt, ist eine Eigenschaft *einer* der beiden
von ihr selbst zitierten Zahlenreihen (Lesart A), nicht der Formel: Lesart A
impliziert die drei Multiplikatoren `1,001633563 / 1,001620961 / 1,001616105`
— genau die drei Werte, die die Quelle als Drift ausgibt. Lesart B braucht
einen einzigen konstanten Multiplikator.

**Nicht verwenden:** der affine Fit `observed ≈ 0,525774 · raw + 5,263 × 10⁻⁴`
für den News-Fall. 3 Punkte gegen 2 freie Parameter — das Repo führt ihn
ausdrücklich als „open lead, not a result".

**Fremdzahl, nicht eigene Messung:** „gilt für 76 von 96 abgerufenen Seiten,
die anderen 20 waren Frischabrufe ohne übernommene Rohscores" stammt
vollständig aus der Sekundärquelle (`docs/score-normalization.md`). Wenn sie in
einen Text soll, muss sie als Fremdangabe gekennzeichnet werden.

## 9. Wie kurz gerenderte Seiten wirklich sind

| | |
|---|---|
| **Wert** | Median **707** gerenderte Wörter. P75 1.355, P90 2.587, P95 3.776, Max 21.682. **22,4 %** der Seiten (121 von 539) bleiben unter 170 Wörtern, also unter einem einzigen Chunk. Median Chunk-Anzahl: 4 |
| **Rohdaten** | `dry-run/source-tranco-74V6X-render.jsonl` (Header + 1000 Zeilen), Feld `measurements.totalWords` |
| **Commit / Datum** | `77dfcda`, 2026-09-09; Scan `checked_at: 2026-09-07T21:00:22Z`, GitHub-Actions-Run `34161247425`, Modus `stock` |
| **Stichprobe** | n = 539 (572 HTTP-erfolgreiche Zeilen minus 33 Leer-Renderings) |
| **Rechenweg** | Verteilung über `totalWords > 0`; Perzentile als nächstgelegener Rang. |
| **Nachrechnen** | `python3 -c "import json,statistics;r=[json.loads(l) for l in open('dry-run/source-tranco-74V6X-render.jsonl')][1:];o=[x for x in r if x.get('status')=='ok' and x['measurements']['totalWords']>0];w=sorted(x['measurements']['totalWords'] for x in o);q=lambda p:w[max(0,round(p/100*len(w))-1)];print(len(w),statistics.median(w),q(75),q(90),q(95),max(w),sum(1 for x in w if x<170))"` |

**Bestätigt:** ja, identisch mit der Tabelle in `docs/renderer-baseline-analysis.md`.

## 10. Was in den ersten drei Chunks landet

| | |
|---|---|
| **Wert** | Sichtbarkeitsabdeckung der ersten 3 Chunks: Median **67,9 %**. Nur **214 von 539 (39,7 %)** Seiten passen vollständig in 3 Chunks. Content-Displacement (Wörter vor dem ersten inhaltlichen Anker): Median **89,5** Wörter = 9,3 % der Seite, P90 aber **703** Wörter = 76,2 % |
| **Rohdaten** | `dry-run/source-tranco-74V6X-render.jsonl`, `measurements.visibleCoverage` / `contentDisplacementWords` / `contentDisplacementRatio` |
| **Commit / Datum** | `77dfcda`, 2026-09-09; Scan 2026-09-07 |
| **Stichprobe** | n = 539; Displacement-Werte nur für 448 Seiten definiert (Rest ohne erkannten Nicht-H1-Anker) |
| **Rechenweg** | `visibleCoverage` = Wörter der ersten 3 Chunks / Gesamtwörter (`lib/measure.mjs`, Zeile 72). Die „3" ist eine **Hypothese** aus dem Kontrolltest der Sekundärquelle (`lib/render.mjs`, Zeile 15: `DEFAULT_VISIBLE_CHUNKS = 3`, kommentiert als „not a confirmed spec"), keine gemessene ChatGPT-Eigenschaft. |
| **Nachrechnen** | `python3 -c "import json,statistics;r=[json.loads(l) for l in open('dry-run/source-tranco-74V6X-render.jsonl')][1:];o=[x for x in r if x.get('status')=='ok' and x['measurements']['totalWords']>0];v=[x['measurements']['visibleCoverage'] for x in o];print(len(v),round(statistics.median(v),4),sum(1 for x in v if x==1))"` |

**Bestätigt:** ja. **Nur mit dem Hypothesen-Hinweis verwenden** — ohne ihn
behauptet die Zahl, ChatGPT lese drei Chunks, und das ist nicht belegt.

## 11. Position des ersten inhaltlichen Ankers

| | |
|---|---|
| **Wert** | Bei **280 von 448** Seiten (62,5 %) liegt der erste inhaltliche Anker in Chunk 1; bei 72 in Chunk 2, bei 33 in Chunk 3 — **385 von 448 (85,9 %)** in den ersten drei. Schlechtester Fall: Chunk 44 |
| **Rohdaten** | `dry-run/source-tranco-74V6X-render.jsonl`, `measurements.firstRelevantChunk` |
| **Commit / Datum** | `77dfcda`, 2026-09-09; Scan 2026-09-07 |
| **Stichprobe** | n = 448 (Seiten mit mindestens einem erkannten Nicht-H1-Anker) |
| **Rechenweg** | Häufigkeitsverteilung von `firstRelevantChunk`; „inhaltlich" = einer der Anker `value_proposition`, `product_service`, `evidence`, `cta` (H1 zählt nicht mit). |
| **Nachrechnen** | `python3 -c "import json,collections;r=[json.loads(l) for l in open('dry-run/source-tranco-74V6X-render.jsonl')][1:];o=[x for x in r if x.get('status')=='ok' and x['measurements']['totalWords']>0];f=[x['measurements']['firstRelevantChunk'] for x in o if x['measurements'].get('firstRelevantChunk')];print(len(f),collections.Counter(f).most_common(5))"` |

**Bestätigt:** ja, identisch mit `docs/renderer-baseline-analysis.md`.

## 12. Anker-Trefferquoten — nur mit Warnung verwendbar

| | |
|---|---|
| **Wert** | Produkt/Leistung erkannt auf **72,4 %** der Seiten, CTA 59,9 %, H1 59,2 %, Evidenz 57,9 %, **Wertversprechen nur 14,3 %** |
| **Rohdaten** | `dry-run/source-tranco-74V6X-render.jsonl`, `measurements.anchors[].found` |
| **Commit / Datum** | `77dfcda`, 2026-09-09; Scan 2026-09-07 |
| **Stichprobe** | n = 539 |
| **Rechenweg** | Anteil der Seiten, bei denen der jeweilige Regex aus `DEFAULT_ANCHORS` (`lib/measure.mjs`, Zeilen 1–7) mindestens einmal matcht. |
| **Nachrechnen** | `python3 -c "import json,collections;r=[json.loads(l) for l in open('dry-run/source-tranco-74V6X-render.jsonl')][1:];o=[x for x in r if x.get('status')=='ok' and x['measurements']['totalWords']>0];c=collections.Counter(a['key'] for x in o for a in x['measurements']['anchors'] if a['found']);print(len(o),c)"` |

**Rechnerisch bestätigt, inhaltlich nur eingeschränkt belastbar.** Zwei harte
Einschränkungen:
1. Die Anker sind **englische Regex-Phrasen**. `lib/measure.mjs` hat seit
   `47db2ce` (2026-09-08) ein Sprachgate, das Ankermetriken für
   Nicht-Englisch auf `null` setzt. Das hier ausgewertete Artefakt stammt vom
   **2026-09-07**, also von *vor* diesem Gate: die Felder `language` und
   `languageCovered` fehlen in allen 572 Zeilen. Die englischen Muster wurden
   also auch auf nicht-englische Seiten angewendet → systematische
   Falsch-Negative. Nachprüfbar: `python3 -c "import json,collections;r=[json.loads(l) for l in open('dry-run/source-tranco-74V6X-render.jsonl')][1:];print(collections.Counter(x['measurements'].get('languageCovered') for x in r if x.get('status')=='ok'))"` → `{None: 572}`.
2. „Wertversprechen" ist der engste Regex von allen (`save money|live better|
   greatest choice|empower the world|productivity|mission|value proposition`).
   Die 14,3 % messen primär diese Wortliste, nicht die Abwesenheit eines
   Wertversprechens. **Nicht als „86 % der Top-Seiten haben kein
   Wertversprechen" verwenden.** Das wäre durch die Daten nicht gedeckt.

## 13. Was gar nicht erst gelesen werden konnte

| | |
|---|---|
| **Wert** | **498 von 1000** Domains (49,8 %) dauerhaft nicht abrufbar. Aufschlüsselung: `dns` 219, `http_403` 99, `timeout` 50, `robots_disallowed` 47, `other` 23, `tls` 23, `http_404` 21, Rest 16 |
| **Rohdaten** | `benchmark/full-scan-cache.jsonl` (1000 Zeilen), Feld `error_category`; identische Zählung im Header von `benchmark/page-contents-benchmark.jsonl` |
| **Commit / Datum** | `a6f18c9`, 2026-09-09; zwei Abrufversuche (2026-09-07 und 2026-09-09) |
| **Stichprobe** | n = 1000 |
| **Rechenweg** | Häufigkeit von `error_category` über alle Zeilen mit `status != 'ok'`. Eine Domain gilt als dauerhaft gescheitert, wenn Erstversuch **und** Retry scheiterten. |
| **Nachrechnen** | `python3 -c "import json,collections;r=[json.loads(l) for l in open('benchmark/full-scan-cache.jsonl')];print(collections.Counter(x['status'] for x in r));print(collections.Counter(x.get('error_category') for x in r if x['status']!='ok').most_common())"` |

**Bestätigt:** ja. Teilzahlen, alle nachgerechnet:
* `.net` ist **12,9 %** der Gesamtliste, aber **32,9 %** der DNS-Fehler → relatives Risiko **2,55×**. Ursache: Tranco rankt nach passivem DNS-Anfragevolumen, damit stehen CDN-Edge-Hosts und Tracking-Pixel (`akamaiedge.net`, `cloudfront.net`, `demdex.net`, `ytimg.com`) in der Liste, die als bloße Apex-Domain gar nicht auflösen. **Keine Aussage über kaputte Webseiten.**
* `.ru` ist 4,5 % der Liste, aber 17,4 % der TLS-Fehler → **3,86×**, n = 4. Zu klein für eine Aussage, nur als Hinweis.
* `http_403` ist **nicht** bei den prominenten Domains konzentriert: Median-Rang **651**, nur **3 von 99** im Rang ≤ 100 (Erwartung 10).
* `robots_disallowed` ist es dagegen sehr wohl: **12 von 47** im Rang ≤ 100 (2,55×) — `facebook.com` (3), `instagram.com` (11), `twitter.com` (15), `netflix.com` (41), `x.com` (50), `chatgpt.com` (77), `baidu.com` (85) u. a. Das ist ein **erklärter Ausschluss** durch robots.txt, den der Fetcher respektiert, keine Blockade.
* Nachrechnen: `python3 -c "import json,statistics,collections;r=[json.loads(l) for l in open('benchmark/full-scan-cache.jsonl')];t=lambda d:d.rsplit('.',1)[-1];a=collections.Counter(t(x['domain']) for x in r);d=[x for x in r if x.get('error_category')=='dns'];f=[x for x in r if x.get('error_category')=='http_403'];b=[x for x in r if x.get('error_category')=='robots_disallowed'];print('net RR',round((collections.Counter(t(x['domain']) for x in d)['net']/len(d))/(a['net']/1000),2));print('403 median rank',statistics.median(x['rank'] for x in f),'top100',sum(1 for x in f if x['rank']<=100));print('robots top100',sum(1 for x in b if x['rank']<=100),'/',len(b))"`

---

## Widersprüche, veraltete Werte, Lücken

### Widersprüche zwischen Dateien

**W1 — Die 502er-Population verletzt die eigene Kohorten-Definition des Repos.**
`docs/data-quality-audit.md` (Commit `b05ea4c`) definiert „Empty render" als
„zero words" und setzt die nutzbare Population ausdrücklich auf **539, nicht
572**. Das Boundary-Shift-Skript `benchmark/03-full-width-diff.mjs` filtert
dagegen auf `stock.char_length > 0` und lässt damit **27 Domains** durch, die in
beiden Modi `total_chunks == 0` und `char_length == 1` haben. Alle 27 zählen als
„identical". Folge: die publizierte Quote 87 % ist zu niedrig; nach der eigenen
Definition des Repos sind es **92,2 %** (438/475) — dieser Zähler ist
inzwischen durch W3 überholt, die Kohortenzahl 475 bleibt gültig.
**Am 2026-09-26 korrigiert:** `benchmark/03-full-width-diff.mjs` gibt jetzt
zusätzlich `non_empty_cohort` aus, `docs/findings-for-metehan.md` Abschnitt 4,
`benchmark/page-contents-vs-stock-full.md` und `README.md` nennen beide Zahlen.
Keine Zeile aus `full-comparison.jsonl` entfernt.

**W3 — `boundary_shift` zählte die Gesamtwortzahl als Chunk-Grenze.**
`boundaries_markdown` / `boundaries_plain` sind Arrays kumulierter Wort-Offsets
mit einem Eintrag pro Chunk, der letzte Eintrag ist also die Gesamtwortzahl der
Seite und keine Grenze zwischen zwei Chunks — `02-build-full-benchmark.mjs:89`
verwendet ihn selbst als `total_words_markdown`. `03-full-width-diff.mjs`
verglich die Arrays vollständig (`arraysEqual`), sodass eine Seite mit einem
einzigen zusätzlichen Wort als Grenzverschiebung galt, auch bei nur einem Chunk,
wo es keine innere Grenze gibt. 65 der 438 gemeldeten Shifts waren beidseitig
einchunkig, 73 insgesamt reine Wortzahl-Effekte.
**Am 2026-09-27 korrigiert:** das Skript vergleicht `boundaries_*.slice(0,-1)`,
meldet `total_words_shift_only` getrennt und erzwingt per `throw`, dass
`multi_chunk_reassignment == boundary_shift` bleibt. Neue Werte: 365/502
(72,7 %), 365/475 (76,8 %), bedingt 96,5 % / 97,1 % (Abschnitt 1b). Betroffen
und nachgezogen: `README.md`, `docs/findings-for-metehan.md` Abschnitte 4 und 6,
`benchmark/page-contents-vs-stock-full.md`, dieses Blatt. Keine Zeile aus
`full-comparison.jsonl` entfernt; die Datei wurde mit den neuen Feldern neu
geschrieben.

**W2 — Der 99-%-Wert beim Link-Prädiktor ist falsch (richtig: 97 %).**
Beide Dokumente (`docs/findings-for-metehan.md` Abschnitt 4 und
`benchmark/page-contents-vs-stock-full.md`) geben für Q1 gleichzeitig
`n = 125` und den Split `50 + 74 = 124` an — eine Domain fehlt. Es ist
`adobe.io` (Rang 175, `link_density` = 0,005160684963640629, genau die
Q1-Obergrenze, Kategorie `cosmetic`). Mit ihr: **75 Domains, 73 Shifts =
97,3 %**; die zweite Nicht-Shift-Domain ist `cloudflareinsights.com`. Die
99 % entstehen nur, wenn man die Grenzdomain stillschweigend fallen lässt.
**Am 2026-09-26 in allen drei Dateien korrigiert** (75 | 73 (97 %)), Split jetzt
als `q1_zero_vs_nonzero_links` aus dem Skript reproduzierbar.

**W3 — „Wortzahl ändert sich nicht" gilt nur für die Ankerhülle, nicht für den
Moduswechsel.** `docs/findings-for-metehan.md` Abschnitt 3 ist für sich korrekt
und getestet. Im Vergleich `stock` ↔ `page_contents` ändert sich die Wortzahl
aber bei **433 von 473** Domains (244 mehr, 189 weniger), weil zusätzlich die
Markdown-Linksyntax entfällt. Kein Fehler in der Doku, aber eine Stelle, an der
ein Text sehr leicht falsch wird.

### Veraltete Werte

**V1 — Das Anker-Artefakt vom 2026-09-07 stammt von vor dem Sprachgate
(`47db2ce`, 2026-09-08).** Alle 572 Zeilen haben `languageCovered: None`.
Englische Regex-Anker wurden auf alle Sprachen angewendet. Betrifft
ausschließlich die Zahlen in Abschnitt 12.

**V2 — Die Dry-Run-Aussage „glatter Quartilsgradient" ist überholt.** Die
40-Domain-Stichprobe zeigte 80 % Shift im obersten und 10 % im untersten
Dichte-Quartil. Über die volle Population liegen Q2–Q4 bei 93–97 % und Q1 bei
64 %. Die Stichprobe war verzerrt: 18 von 20 Domains ihres unteren Quartils
hatten Dichte exakt 0 (`dry-run/sample.json`). **Nicht mehr als Gradient
erzählen** — der Effekt ist ein Schwellenwert bei „mindestens ein Link".

### Lücken

**L1 — Kein einziger echter ChatGPT-SSE-Dump im Repo.** `bin/sse-capture.mjs`
existiert, wurde laut `docs/findings-for-metehan.md` Abschnitt 5 **nie
ausgeführt**, ist nicht validiert und hängt an einem Header, der möglicherweise
nicht mehr funktioniert. Alle Render- und Normalisierungszahlen sind Simulation
gegen Sekundärquelle.

**L2 — Kein Fidelity-Wert gegen echten Output.** `bin/chatgpt-render-fidelity.mjs`
und `docs/fidelity-protocol.md` existieren, aber beide Fixtures
(`experiments/fixtures/fidelity-sample-*.json`) tragen `"_synthetic": true` und
den Hinweis „Do not cite this fixture as fidelity evidence". Es gibt keine Zahl
für „wie nah ist die Simulation an ChatGPT".

**L3 — Der `page_contents`-Benchmark ist schemal unvollständig.**
`benchmark/page-contents-benchmark.jsonl` enthält Chunk-Anzahl, Grenzen,
Wort- und Zeichenzahl, aber **kein** `anchorCoverage`, `meta_tags` oder
`html_sha256`/`markdown_sha256` — `measureChunks()` wurde für diesen Lauf nicht
erneut aufgerufen (im Header der Datei dokumentiert). Alle Anker-Zahlen
(Abschnitte 10–12) stammen deshalb aus dem **`stock`**-Artefakt. Es gibt keinen
Anker-Vergleich zwischen den Modi.

**L4 — Die Retrieval-Beobachtungsspur ist eingestellt und liefert keine
verwertbaren Zahlen.** Batch 1: **75 von 92** Läufen `automation_error`
(fast alle „Target crashed"), nur **9 von 92 (9,8 %)** mit Quellendaten.
Batch 2 nach dem Retry-Fix: **46 von 90** dauerhaft gescheitert (51 %),
**32 von 90 (35,6 %)** mit Quellendaten. Nachrechnen:
`cd experiments/public-chatgpt-baseline && python3 -c "import json
for f in ['raw-observations-batch1-v3-noretry.jsonl','raw-observations-batch2-v3-retry-diagnostic.jsonl']:
    r=[json.loads(l) for l in open(f)]
    print(f,len(r),sum(1 for x in r if x.get('automation_error')),sum(1 for x in r if x.get('sources')))"`
Der v4-Prompt-Katalog (40 Einträge, inkl. News-Kategorie) wurde **nie
gelaufen**. Die im Repo genannte Begründungszahl (~30 Mio. Zitationen im
Vergleichsdatensatz) stammt aus der Sekundärquelle und ist hier **nicht
verifiziert**.

**L5 — Frischabruf vs. Vorindexierung ist mit diesen Daten unentscheidbar.**
Das unterscheidende Signal (werden Rohscores aus dem Suchergebnis-Record in den
Seiten-Record übernommen und reskaliert?) existiert nur im Debug-SSE-Stream.
Die öffentliche ChatGPT-UI zeigt, *welche* Quellen genutzt wurden, nicht *wie*
sie bewertet wurden. Das ist eine Grenze des Beobachtungskanals, keine
fehlende Arbeit — und aus demselben Grund ist der News-Zielwert 0,5 aus
Abschnitt 8 nicht überprüfbar.

---

## Belastbarkeitsampel

| Zahl | Status |
|---|---|
| 1 Boundary Shift 72,7 % / 1b bedingt 96,5 % / 97,1 % | **grün** — nach Korrektur der Grenzdefinition 2026-09-27 (W3); alte Werte 87 % / 92 % / 74 % nicht mehr verwenden |
| 5 Modi + 8/8 vs. 4/8 | **grün**, mit Hinweis „gegen eigene Transkription, nicht gegen echtes ChatGPT" |
| 6 −58 % Zeichen / −4,5 % Wörter, 244 vs. 189 | **grün** |
| 7 ~2 % des HTML | **grün**, als Simulationswert kennzeichnen |
| 8 Normalisierung 1,8e−7 / News nicht reproduziert | **grün**, n = 2 Beispiele offenlegen |
| 9 Median 707 Wörter / 22,4 % unter 170 | **grün** |
| 13 498/1000 nicht abrufbar + Teilquoten | **grün** |
| 4 Link-Prädiktor | **gelb** — 0 % vs. 80 % (nicht 14 % vs. 97 %, erst recht nicht 99 %) |
| 10 Sichtbarkeit erste 3 Chunks | **gelb** — „3" ist Hypothese, nicht Messung |
| 12 Anker-Trefferquoten, v. a. „Wertversprechen 14,3 %" | **rot** — englische Regex ohne Sprachgate (V1) |
| „76 von 96 Seiten", „~30 Mio. Zitationen" | **rot** — Fremdangaben, hier nicht verifiziert |
