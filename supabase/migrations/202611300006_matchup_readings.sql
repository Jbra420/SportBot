-- Additive: AI matchup readings, append-only like risk assessments.
BEGIN;
CREATE TABLE matchup_readings (
    id UUID PRIMARY KEY,
    home_id UUID NOT NULL,
    away_id UUID NOT NULL,
    fingerprint VARCHAR NOT NULL,
    method_version VARCHAR NOT NULL,
    payload JSON NOT NULL,
    created_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX ix_matchup_readings_home_id ON matchup_readings(home_id);
CREATE INDEX ix_matchup_readings_away_id ON matchup_readings(away_id);
CREATE INDEX ix_matchup_readings_fingerprint ON matchup_readings(fingerprint);
CREATE TRIGGER immutable_matchup_reading BEFORE UPDATE OR DELETE ON matchup_readings
    FOR EACH ROW EXECUTE FUNCTION immutable_prediction();
ALTER TABLE matchup_readings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON matchup_readings FROM anon, authenticated;
COMMIT;
