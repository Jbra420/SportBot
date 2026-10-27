-- Safe catalog-only seed. No real teams, fixtures or invented live statistics.
INSERT INTO sports(slug,name) VALUES ('football','Fútbol'),('basketball','Baloncesto')
ON CONFLICT(slug) DO NOTHING;
INSERT INTO data_sources(code,name,url) VALUES
 ('api-football','API-Football / API-Sports','https://www.api-football.com/'),
 ('demo','SportBot · datos ficticios',NULL)
ON CONFLICT(code) DO NOTHING;
-- Start the backend in DATA_PROVIDER_MODE=demo for an explicitly fictional demo dataset.
