-- football-data.org: explicit opt-in source for on-demand team form and head-to-head.
INSERT INTO data_sources(code, name, url)
VALUES ('football-data', 'football-data.org', 'https://www.football-data.org/')
ON CONFLICT (code) DO NOTHING;
