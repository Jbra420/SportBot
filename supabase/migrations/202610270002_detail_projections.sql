BEGIN;
-- Keep normalized query tables in sync with the exact raw detail snapshot.
CREATE FUNCTION project_game_details() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
DECLARE item jsonb; team_uuid uuid; source_uuid uuid; provider_code text;
BEGIN
  SELECT provider INTO provider_code FROM games WHERE id=NEW.game_id;
  SELECT id INTO source_uuid FROM data_sources WHERE code=provider_code;
  FOR item IN SELECT * FROM jsonb_array_elements((NEW.payload->'items')::jsonb) LOOP
    SELECT entity_id INTO team_uuid FROM external_ids
      WHERE provider=provider_code AND kind='team' AND external_id=item->'team'->>'id';
    IF NEW.kind='statistics' AND team_uuid IS NOT NULL THEN
      INSERT INTO game_team_statistics(game_id,team_id,source_id,statistics)
        VALUES(NEW.game_id,team_uuid,source_uuid,item->'statistics')
        ON CONFLICT(game_id,team_id,source_id) DO UPDATE SET statistics=excluded.statistics;
    ELSIF NEW.kind='lineups' AND team_uuid IS NOT NULL THEN
      INSERT INTO game_lineups(game_id,team_id,source_id,confirmed,details)
        VALUES(NEW.game_id,team_uuid,source_uuid,true,item)
        ON CONFLICT(game_id,team_id,source_id) DO UPDATE SET confirmed=true,details=excluded.details;
    ELSIF NEW.kind='injuries' AND item->'player'->>'id' IS NOT NULL THEN
      INSERT INTO player_availability(game_id,source_id,external_player_id,details)
        VALUES(NEW.game_id,source_uuid,item->'player'->>'id',item)
        ON CONFLICT(game_id,source_id,external_player_id) DO UPDATE SET details=excluded.details;
    END IF;
  END LOOP;
  RETURN NEW;
END $$;
CREATE TRIGGER project_game_details AFTER INSERT OR UPDATE ON game_details
  FOR EACH ROW EXECUTE FUNCTION project_game_details();
COMMIT;
