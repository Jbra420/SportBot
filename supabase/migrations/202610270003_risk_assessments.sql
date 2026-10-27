-- Additive: never rewrites published forecasts, results or previous migrations.
BEGIN;
CREATE TABLE risk_assessments (
    id UUID PRIMARY KEY,
    prediction_id UUID REFERENCES prediction_runs(id),
    method_version VARCHAR NOT NULL,
    payload JSON NOT NULL,
    created_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX ix_risk_assessments_prediction_id ON risk_assessments(prediction_id);
CREATE TRIGGER immutable_risk_assessment BEFORE UPDATE OR DELETE ON risk_assessments
    FOR EACH ROW EXECUTE FUNCTION immutable_prediction();
ALTER TABLE risk_assessments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON risk_assessments FROM anon, authenticated;
COMMIT;
