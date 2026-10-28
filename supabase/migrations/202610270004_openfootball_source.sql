-- Pinned CC0 historical source; no retrospective forecast publication.
INSERT INTO data_sources(code, name, url)
VALUES ('openfootball', 'OpenFootball · historial CC0', 'https://github.com/openfootball/football.json')
ON CONFLICT (code) DO NOTHING;
