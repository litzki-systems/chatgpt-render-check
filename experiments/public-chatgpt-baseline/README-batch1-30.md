# Notiz zu raw-observations.jsonl (Commit 301e330)

Dieser Beobachtungslauf (92 Runs, 84 mit verwertbaren Quellen, 8 ohne Ergebnis durch vereinzelte Browser-Abstürze während des Laufs) wurde mit folgendem Stand erzeugt:

- Prompt-Katalog: v3 (30 Prompts, 3 Kategorien: informational, commercial, problem). Die News-Kategorie aus v4 ist NICHT enthalten.
- `search_activated` war zum Zeitpunkt dieses Laufs im Runner-Code hart auf `true` gesetzt (Bugfix erst in Commit a86cbca eingespielt, danach). Der Wert in diesem Datensatz ist daher nicht verlässlich als tatsächlicher Beobachtungswert zu behandeln, sondern als Platzhalter.
- Lief vollständig ohne ChatGPT-Anmeldung (öffentlicher, nicht eingeloggter Zugang).

Für eine vollständige Auswertung inklusive News-Kategorie und einem verlässlichen `search_activated`-Wert ist ein neuer Lauf mit dem aktuellen Code (nach a86cbca) und dem v4-Katalog nötig.
