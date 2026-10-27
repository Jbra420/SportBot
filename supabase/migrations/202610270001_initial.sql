-- SportBot v0.1. Apply once through Supabase migrations.
BEGIN;

CREATE TABLE catalog_entities (
	id UUID NOT NULL, 
	kind VARCHAR NOT NULL, 
	payload JSON NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (id)
)

;
CREATE INDEX ix_catalog_entities_kind ON catalog_entities (kind);

CREATE TABLE chat_threads (
	id UUID NOT NULL, 
	owner_id VARCHAR NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (id)
)

;
CREATE INDEX ix_chat_threads_owner_id ON chat_threads (owner_id);

CREATE TABLE provider_cache (
	key VARCHAR NOT NULL, 
	payload JSON NOT NULL, 
	expires_at FLOAT NOT NULL, 
	PRIMARY KEY (key)
)

;

CREATE TABLE sync_runs (
	id UUID NOT NULL, 
	kind VARCHAR NOT NULL, 
	started_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	finished_at TIMESTAMP WITH TIME ZONE, 
	processed INTEGER NOT NULL, 
	status VARCHAR NOT NULL, 
	error VARCHAR, 
	next_run_at TIMESTAMP WITH TIME ZONE, 
	PRIMARY KEY (id)
)

;

CREATE TABLE usage_budgets (
	key VARCHAR NOT NULL, 
	used INTEGER NOT NULL, 
	PRIMARY KEY (key)
)

;

CREATE TABLE chat_messages (
	id UUID NOT NULL, 
	thread_id UUID NOT NULL, 
	role VARCHAR NOT NULL, 
	content VARCHAR NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(thread_id) REFERENCES chat_threads (id)
)

;
CREATE INDEX ix_chat_messages_thread_id ON chat_messages (thread_id);

CREATE TABLE external_ids (
	id UUID NOT NULL, 
	provider VARCHAR NOT NULL, 
	kind VARCHAR NOT NULL, 
	external_id VARCHAR NOT NULL, 
	entity_id UUID NOT NULL, 
	PRIMARY KEY (id), 
	UNIQUE (provider, kind, external_id), 
	FOREIGN KEY(entity_id) REFERENCES catalog_entities (id)
)

;
CREATE INDEX ix_external_ids_entity_id ON external_ids (entity_id);

CREATE TABLE games (
	id UUID NOT NULL, 
	competition_id UUID NOT NULL, 
	home_id UUID NOT NULL, 
	away_id UUID NOT NULL, 
	starts_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	status VARCHAR NOT NULL, 
	provider VARCHAR NOT NULL, 
	payload JSON NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(id) REFERENCES catalog_entities (id), 
	FOREIGN KEY(competition_id) REFERENCES catalog_entities (id), 
	FOREIGN KEY(home_id) REFERENCES catalog_entities (id), 
	FOREIGN KEY(away_id) REFERENCES catalog_entities (id)
)

;
CREATE INDEX ix_games_away_id ON games (away_id);
CREATE INDEX ix_games_competition_id ON games (competition_id);
CREATE INDEX ix_games_home_id ON games (home_id);
CREATE INDEX ix_games_provider ON games (provider);
CREATE INDEX ix_games_starts_at ON games (starts_at);
CREATE INDEX ix_games_status ON games (status);

CREATE TABLE game_details (
	id UUID NOT NULL, 
	game_id UUID NOT NULL, 
	kind VARCHAR NOT NULL, 
	payload JSON NOT NULL, 
	PRIMARY KEY (id), 
	UNIQUE (game_id, kind), 
	FOREIGN KEY(game_id) REFERENCES games (id)
)

;
CREATE INDEX ix_game_details_game_id ON game_details (game_id);

CREATE TABLE prediction_runs (
	id UUID NOT NULL, 
	game_id UUID NOT NULL, 
	fingerprint VARCHAR NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	payload JSON NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(game_id) REFERENCES games (id), 
	UNIQUE (fingerprint)
)

;
CREATE INDEX ix_prediction_runs_created_at ON prediction_runs (created_at);
CREATE INDEX ix_prediction_runs_game_id ON prediction_runs (game_id);

CREATE TABLE prediction_results (
	id UUID NOT NULL, 
	run_id UUID NOT NULL, 
	payload JSON NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (id), 
	UNIQUE (run_id), 
	FOREIGN KEY(run_id) REFERENCES prediction_runs (id)
)

;
-- Domain projections retain canonical UUIDs. JSON snapshots preserve provider fields.
CREATE TABLE sports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), slug text NOT NULL UNIQUE,
  name text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO sports(slug,name) VALUES ('football','Fútbol'),('basketball','Baloncesto');
CREATE TABLE countries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL UNIQUE, code text,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE competitions (
  id uuid PRIMARY KEY REFERENCES catalog_entities(id), sport_id uuid NOT NULL REFERENCES sports(id),
  country_id uuid REFERENCES countries(id), name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE seasons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), competition_id uuid NOT NULL REFERENCES competitions(id),
  year integer NOT NULL CHECK(year BETWEEN 1900 AND 2200), coverage jsonb NOT NULL DEFAULT '{}',
  UNIQUE(competition_id,year), created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE teams (
  id uuid PRIMARY KEY REFERENCES catalog_entities(id), sport_id uuid NOT NULL REFERENCES sports(id), name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE players (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), sport_id uuid NOT NULL REFERENCES sports(id), name text NOT NULL,
  external_ids jsonb NOT NULL DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE roster_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), player_id uuid NOT NULL REFERENCES players(id),
  team_id uuid NOT NULL REFERENCES teams(id), season_id uuid REFERENCES seasons(id),
  valid_from date NOT NULL, valid_until date, CHECK(valid_until IS NULL OR valid_until>=valid_from),
  UNIQUE(player_id,team_id,valid_from), created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE data_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), code text NOT NULL UNIQUE, name text NOT NULL, url text,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO data_sources(code,name,url) VALUES
 ('api-football','API-Football / API-Sports','https://www.api-football.com/'),
 ('demo','SportBot · datos ficticios',NULL);
CREATE TABLE game_team_statistics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), game_id uuid NOT NULL REFERENCES games(id), team_id uuid NOT NULL REFERENCES teams(id),
  source_id uuid NOT NULL REFERENCES data_sources(id), statistics jsonb NOT NULL,
  UNIQUE(game_id,team_id,source_id), created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE player_game_statistics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), game_id uuid NOT NULL REFERENCES games(id), player_id uuid NOT NULL REFERENCES players(id),
  source_id uuid NOT NULL REFERENCES data_sources(id), statistics jsonb NOT NULL,
  UNIQUE(game_id,player_id,source_id), created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE player_availability (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), game_id uuid NOT NULL REFERENCES games(id), player_id uuid REFERENCES players(id),
  source_id uuid NOT NULL REFERENCES data_sources(id), external_player_id text NOT NULL, details jsonb NOT NULL,
  UNIQUE(game_id,source_id,external_player_id), created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE game_lineups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), game_id uuid NOT NULL REFERENCES games(id), team_id uuid NOT NULL REFERENCES teams(id),
  source_id uuid NOT NULL REFERENCES data_sources(id), confirmed boolean NOT NULL DEFAULT false, details jsonb NOT NULL,
  UNIQUE(game_id,team_id,source_id), created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE prediction_models (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), code text NOT NULL, version text NOT NULL,
  parameters jsonb NOT NULL DEFAULT '{}', UNIQUE(code,version),
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE prediction_runs ADD COLUMN model_id uuid REFERENCES prediction_models(id);
CREATE TABLE prediction_markets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), run_id uuid NOT NULL REFERENCES prediction_runs(id),
  code text NOT NULL, label text NOT NULL, probability double precision NOT NULL CHECK(probability>=0 AND probability<=1),
  UNIQUE(run_id,code), created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE prediction_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), run_id uuid NOT NULL REFERENCES prediction_runs(id),
  source_key text NOT NULL, snapshot jsonb NOT NULL, UNIQUE(run_id,source_key),
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE market_odds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), game_id uuid NOT NULL REFERENCES games(id), market text NOT NULL,
  decimal_odds numeric NOT NULL CHECK(decimal_odds>1), source_id uuid REFERENCES data_sources(id),
  captured_at timestamptz NOT NULL DEFAULT now(), manual boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE games ADD CONSTRAINT different_teams CHECK(home_id<>away_id);
ALTER TABLE games ADD CONSTRAINT valid_game_status CHECK(status IN ('scheduled','live','finished','postponed','cancelled'));
ALTER TABLE games ADD CONSTRAINT competition_projection FOREIGN KEY(competition_id) REFERENCES competitions(id);
ALTER TABLE games ADD CONSTRAINT home_projection FOREIGN KEY(home_id) REFERENCES teams(id);
ALTER TABLE games ADD CONSTRAINT away_projection FOREIGN KEY(away_id) REFERENCES teams(id);
ALTER TABLE usage_budgets ADD CONSTRAINT nonnegative_usage CHECK(used>=0);
ALTER TABLE sync_runs ADD CONSTRAINT nonnegative_processed CHECK(processed>=0);
ALTER TABLE chat_messages ADD CONSTRAINT valid_chat_role CHECK(role IN ('user','assistant'));

CREATE FUNCTION project_catalog() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
DECLARE country_uuid uuid; sport_uuid uuid;
BEGIN
  IF NEW.payload->>'name' IS NULL THEN RETURN NEW; END IF;
  SELECT id INTO sport_uuid FROM sports WHERE slug=coalesce(NEW.payload->>'sport','football');
  IF NEW.kind='competition' THEN
    INSERT INTO countries(name) VALUES(NEW.payload->>'country') ON CONFLICT(name) DO NOTHING;
    SELECT id INTO country_uuid FROM countries WHERE name=NEW.payload->>'country';
    INSERT INTO competitions(id,sport_id,country_id,name) VALUES(NEW.id,sport_uuid,country_uuid,NEW.payload->>'name')
      ON CONFLICT(id) DO UPDATE SET name=excluded.name,country_id=excluded.country_id;
    INSERT INTO seasons(competition_id,year,coverage) VALUES(NEW.id,(NEW.payload->>'season')::integer,coalesce((NEW.payload->'coverage')::jsonb,'{}'))
      ON CONFLICT(competition_id,year) DO UPDATE SET coverage=excluded.coverage;
  ELSIF NEW.kind='team' THEN
    INSERT INTO teams(id,sport_id,name) VALUES(NEW.id,sport_uuid,NEW.payload->>'name')
      ON CONFLICT(id) DO UPDATE SET name=excluded.name;
  ELSIF NEW.kind='country' THEN
    INSERT INTO countries(id,name,code) VALUES(NEW.id,NEW.payload->>'name',NEW.payload->>'code')
      ON CONFLICT(name) DO UPDATE SET code=excluded.code;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER project_catalog AFTER INSERT OR UPDATE ON catalog_entities FOR EACH ROW EXECUTE FUNCTION project_catalog();

CREATE FUNCTION register_prediction_model() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
  INSERT INTO prediction_models(code,version) VALUES(NEW.payload->>'model',NEW.payload->>'version') ON CONFLICT(code,version) DO NOTHING;
  SELECT id INTO NEW.model_id FROM prediction_models WHERE code=NEW.payload->>'model' AND version=NEW.payload->>'version';
  RETURN NEW;
END $$;
CREATE TRIGGER register_prediction_model BEFORE INSERT ON prediction_runs FOR EACH ROW EXECUTE FUNCTION register_prediction_model();
CREATE FUNCTION project_prediction() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
DECLARE item jsonb;
BEGIN
  FOR item IN SELECT * FROM jsonb_array_elements((NEW.payload->'markets')::jsonb) LOOP
    INSERT INTO prediction_markets(run_id,code,label,probability) VALUES(NEW.id,item->>'code',item->>'label',(item->>'probability')::double precision);
  END LOOP;
  FOR item IN SELECT * FROM jsonb_array_elements((NEW.payload->'sources')::jsonb) LOOP
    INSERT INTO prediction_sources(run_id,source_key,snapshot) VALUES(NEW.id,item->>'id',item);
  END LOOP;
  RETURN NEW;
END $$;
CREATE TRIGGER project_prediction AFTER INSERT ON prediction_runs FOR EACH ROW EXECUTE FUNCTION project_prediction();

CREATE FUNCTION immutable_prediction() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'Published predictions and settled results are immutable'; END $$;
CREATE FUNCTION touch_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at=now(); RETURN NEW; END $$;
DO $$ DECLARE tab text;
BEGIN
  FOREACH tab IN ARRAY ARRAY['prediction_runs','prediction_results','prediction_markets','prediction_sources'] LOOP
    EXECUTE format('CREATE TRIGGER immutable_prediction BEFORE UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION immutable_prediction()',tab);
  END LOOP;
  FOREACH tab IN ARRAY ARRAY['catalog_entities','chat_threads','provider_cache','sync_runs','usage_budgets','chat_messages','external_ids','games','game_details','prediction_runs','prediction_results','sports','countries','competitions','seasons','teams','players','roster_memberships','data_sources','game_team_statistics','player_game_statistics','player_availability','game_lineups','prediction_models','prediction_markets','prediction_sources','market_odds'] LOOP
    EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now()',tab);
    EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now()',tab);
    EXECUTE format('CREATE TRIGGER touch_updated_at BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION touch_updated_at()',tab);
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY',tab);
    EXECUTE format('REVOKE ALL ON TABLE %I FROM anon, authenticated',tab);
  END LOOP;
END $$;
-- Default-deny for administrative tables. The backend connects with a server-only DB role.
GRANT SELECT ON chat_threads,chat_messages TO authenticated;
CREATE POLICY own_thread_read ON chat_threads FOR SELECT TO authenticated
  USING(owner_id=(SELECT auth.uid())::text);
CREATE POLICY own_message_read ON chat_messages FOR SELECT TO authenticated
  USING(EXISTS(SELECT 1 FROM chat_threads t WHERE t.id=thread_id AND t.owner_id=(SELECT auth.uid())::text));
-- All writes remain server-side. Authenticated writes require a future explicit API authorization layer.
CREATE INDEX games_competition_date ON games(competition_id,starts_at);
CREATE INDEX seasons_competition ON seasons(competition_id);
CREATE INDEX teams_sport ON teams(sport_id);
CREATE INDEX competitions_country ON competitions(country_id);
CREATE INDEX players_sport ON players(sport_id);
CREATE INDEX roster_team ON roster_memberships(team_id,season_id);
CREATE INDEX player_stats_game ON player_game_statistics(game_id);
CREATE INDEX availability_game ON player_availability(game_id);
CREATE INDEX lineups_game ON game_lineups(game_id);
CREATE INDEX odds_game_market ON market_odds(game_id,market,captured_at);
CREATE INDEX markets_run ON prediction_markets(run_id);
CREATE INDEX sources_run ON prediction_sources(run_id);
COMMIT;
