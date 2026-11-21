BEGIN;
SET LOCAL statement_timeout = '30s';
SET LOCAL lock_timeout = '5s';
DO $whynot_init$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema NOT IN ('pg_catalog', 'information_schema')
      AND table_type = 'BASE TABLE'
  ) THEN
    RAISE EXCEPTION 'WHYNOT_INIT_REQUIRES_EMPTY_DATABASE';
  END IF;
END;
$whynot_init$;
CREATE SCHEMA app;

CREATE TABLE app.sessions (
  owner text PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE app.recommendations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner text NOT NULL REFERENCES app.sessions (owner),
  scene text,
  energy text NOT NULL,
  budget integer NOT NULL,
  action text NOT NULL,
  category text NOT NULL,
  title text NOT NULL,
  first_step text NOT NULL,
  detail text NOT NULL,
  minutes integer NOT NULL,
  source text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  preference text,
  completed boolean NOT NULL DEFAULT false
);
CREATE INDEX recommendations_owner_created_idx ON app.recommendations (owner, created_at);

-- 随机互动阶段 1+2：互动一对一表与轮次子表。
-- 仅新增表和约束，历史推荐卡片不受影响，可继续展示和反馈。
CREATE TABLE app.interactions (
  id uuid PRIMARY KEY REFERENCES app.recommendations (id),
  owner text NOT NULL REFERENCES app.sessions (owner),
  request_id uuid NOT NULL,
  payload_hash text NOT NULL,
  mode text NOT NULL,
  topic text NOT NULL,
  state text NOT NULL,
  version integer NOT NULL DEFAULT 1,
  is_replacement boolean NOT NULL DEFAULT false,
  scene text,
  energy text NOT NULL,
  budget integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT interactions_owner_request_unique UNIQUE (owner, request_id)
);
CREATE INDEX interactions_owner_created_idx ON app.interactions (owner, created_at);

CREATE TABLE app.turns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  interaction_id uuid NOT NULL REFERENCES app.interactions (id),
  owner text NOT NULL REFERENCES app.sessions (owner),
  request_id uuid NOT NULL,
  version integer NOT NULL,
  user_text text NOT NULL,
  reply_text text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT turns_interaction_request_unique UNIQUE (interaction_id, request_id),
  CONSTRAINT turns_interaction_version_unique UNIQUE (interaction_id, version)
);

-- 随机互动阶段 3+4：看图学词与经确认的近况记忆。
-- 仅新增表和列，历史卡片与既有互动不受影响。

ALTER TABLE app.interactions ADD COLUMN word jsonb;
ALTER TABLE app.interactions ADD COLUMN memory_id uuid;
ALTER TABLE app.interactions ADD COLUMN memory_version integer;
ALTER TABLE app.interactions ADD COLUMN is_revisit boolean NOT NULL DEFAULT false;
ALTER TABLE app.interactions ADD COLUMN last_activity timestamptz NOT NULL DEFAULT now();

ALTER TABLE app.turns ADD COLUMN word jsonb;

CREATE UNIQUE INDEX interactions_id_owner_unique ON app.interactions (id, owner);
CREATE UNIQUE INDEX turns_id_owner_unique ON app.turns (id, owner);

-- 短期图片引用：绑定会话与轮次版本，识别完成或到期后删除。
CREATE TABLE app.images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner text NOT NULL REFERENCES app.sessions (owner),
  interaction_id uuid NOT NULL,
  version integer NOT NULL,
  mime text NOT NULL,
  bytes integer NOT NULL,
  data text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  CONSTRAINT images_interaction_owner_fk FOREIGN KEY (interaction_id, owner) REFERENCES app.interactions (id, owner)
);
CREATE INDEX images_owner_expires_idx ON app.images (owner, expires_at);

-- 候选摘要：绑定来源轮次，同一来源轮次最多一条。
CREATE TABLE app.memory_candidates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner text NOT NULL REFERENCES app.sessions (owner),
  interaction_id uuid NOT NULL,
  turn_id uuid NOT NULL,
  kind text NOT NULL,
  topic text NOT NULL,
  text text NOT NULL,
  version integer NOT NULL DEFAULT 1,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  CONSTRAINT memory_candidates_turn_unique UNIQUE (turn_id),
  CONSTRAINT memory_candidates_turn_owner_fk FOREIGN KEY (turn_id, owner) REFERENCES app.turns (id, owner)
);

-- 已确认记忆：candidate_id 唯一，删除后旧确认无法重建。
CREATE TABLE app.memories (
  id uuid PRIMARY KEY,
  owner text NOT NULL REFERENCES app.sessions (owner),
  candidate_id uuid NOT NULL,
  kind text NOT NULL,
  topic text NOT NULL,
  text text NOT NULL,
  version integer NOT NULL DEFAULT 1,
  confirmed_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  last_prompted_at timestamptz NOT NULL DEFAULT '1970-01-01T00:00:00Z',
  CONSTRAINT memories_candidate_unique UNIQUE (candidate_id)
);
CREATE INDEX memories_owner_kind_expires_idx ON app.memories (owner, kind, expires_at);

-- 更正版次凭据：同版次并发编辑只有一条成功。
CREATE TABLE app.memory_revisions (
  id uuid PRIMARY KEY,
  memory_id uuid NOT NULL REFERENCES app.memories (id) ON DELETE CASCADE,
  version integer NOT NULL,
  text text NOT NULL
);

-- 轮次对记忆版本的依赖：更正或删除后，依赖旧版本的轮次退出后续上下文。
CREATE TABLE app.turn_memories (
  turn_id uuid NOT NULL REFERENCES app.turns (id) ON DELETE CASCADE,
  memory_id uuid NOT NULL,
  version integer NOT NULL,
  PRIMARY KEY (turn_id, memory_id)
);

-- 删除凭据：只存编号与归属，让本人重复删除幂等，未知编号仍按缺失处理。
CREATE TABLE app.memory_deletions (
  id uuid PRIMARY KEY,
  owner text NOT NULL REFERENCES app.sessions (owner),
  deleted_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE app.turns ADD COLUMN IF NOT EXISTS image_ref uuid;
ALTER TABLE app.turns ADD COLUMN recall boolean NOT NULL DEFAULT false;
ALTER TABLE app.turns ADD COLUMN payload_hash text;
UPDATE app.turns SET payload_hash = encode(sha256(convert_to(
  version::text || chr(31) || user_text || chr(31) || coalesce(image_ref::text, ''), 'UTF8'
)), 'hex');
ALTER TABLE app.turns ALTER COLUMN payload_hash SET NOT NULL;
ALTER TABLE app.interactions ADD COLUMN pending_image_id uuid;
ALTER TABLE app.interactions ADD COLUMN opening_seq bigint GENERATED ALWAYS AS IDENTITY;
ALTER TABLE app.memories ADD COLUMN candidate_interaction_id uuid;
ALTER TABLE app.memories ADD COLUMN candidate_version integer;
UPDATE app.memories AS m
SET candidate_interaction_id = c.interaction_id, candidate_version = c.version
FROM app.memory_candidates AS c
WHERE c.id = m.candidate_id AND c.owner = m.owner;

-- A previously interrupted save may have left a turn ahead of the interaction.
-- Remove it so the original request can be retried at the current version.
ALTER TABLE app.memory_candidates DROP CONSTRAINT memory_candidates_turn_owner_fk;
ALTER TABLE app.memory_candidates ADD CONSTRAINT memory_candidates_turn_owner_fk
  FOREIGN KEY (turn_id, owner) REFERENCES app.turns (id, owner) ON DELETE CASCADE;
ALTER TABLE app.turns ADD CONSTRAINT turns_interaction_owner_fk
  FOREIGN KEY (interaction_id, owner) REFERENCES app.interactions (id, owner);
DELETE FROM app.turns AS t USING app.interactions AS i
WHERE t.interaction_id = i.id AND t.version >= i.version;

UPDATE app.interactions AS i
SET pending_image_id = (
  SELECT img.id FROM app.images AS img
  WHERE img.interaction_id = i.id AND img.owner = i.owner AND img.version < i.version
  ORDER BY img.version DESC, img.created_at DESC, img.id LIMIT 1
)
WHERE i.mode = 'photo' AND i.state = 'awaiting_image' AND i.version > 1;

-- Earlier revisit turns did not consistently record indirect dependencies.
INSERT INTO app.turn_memories (turn_id, memory_id, version)
SELECT t.id, i.memory_id, i.memory_version
FROM app.turns AS t JOIN app.interactions AS i ON i.id = t.interaction_id
WHERE i.is_revisit AND i.memory_id IS NOT NULL AND i.memory_version IS NOT NULL
ON CONFLICT DO NOTHING;

-- Edits no longer need a second copy of previous memory text.
DELETE FROM app.memory_revisions;
CREATE INDEX interactions_activity_idx ON app.interactions (last_activity)
  WHERE state IN ('open', 'awaiting_image');
CREATE INDEX interactions_opening_history_idx ON app.interactions (owner, created_at DESC, opening_seq DESC);
CREATE INDEX images_expiry_idx ON app.images (expires_at);
CREATE INDEX memory_candidates_expiry_idx ON app.memory_candidates (expires_at);
CREATE INDEX memories_expiry_idx ON app.memories (expires_at);

CREATE FUNCTION app.redact_invalid_memory_turns(p_owner text, p_now timestamptz)
RETURNS void LANGUAGE sql SET search_path = pg_catalog AS $$
  WITH invalid_turns AS (
    SELECT t.id
    FROM app.turns AS t
    WHERE t.owner = p_owner AND EXISTS (
      SELECT 1 FROM app.turn_memories AS d
      WHERE d.turn_id = t.id AND NOT EXISTS (
        SELECT 1 FROM app.memories AS m
        WHERE m.id = d.memory_id AND m.owner = p_owner
          AND m.version = d.version AND m.expires_at > p_now
      )
    )
  ), redacted AS (
    UPDATE app.turns AS t SET user_text = '', reply_text = ''
    FROM invalid_turns AS i WHERE t.id = i.id AND t.reply_text <> ''
    RETURNING t.id
  )
  DELETE FROM app.memory_candidates AS c USING redacted AS r WHERE c.turn_id = r.id;
$$;

CREATE FUNCTION app.clear_interaction(p_owner text, p_id uuid, p_state text)
RETURNS void LANGUAGE sql SET search_path = pg_catalog AS $$
  UPDATE app.interactions SET state = p_state, word = NULL, pending_image_id = NULL,
    memory_id = NULL, memory_version = NULL
  WHERE id = p_id AND owner = p_owner;
  DELETE FROM app.images WHERE interaction_id = p_id AND owner = p_owner;
  DELETE FROM app.turns WHERE interaction_id = p_id AND owner = p_owner;
$$;

-- Run from an independent scheduler. The owner lock also protects HTTP
-- commits, so expiry and memory invalidation cannot race a committed reply.
CREATE FUNCTION app.purge_expired(p_now timestamptz DEFAULT statement_timestamp())
RETURNS void LANGUAGE plpgsql SET search_path = pg_catalog AS $$
DECLARE
  expired_owner text;
  expired_id uuid;
BEGIN
  FOR expired_owner IN
    SELECT s.owner FROM app.sessions AS s JOIN (
      SELECT owner FROM app.interactions WHERE state IN ('open', 'awaiting_image')
        AND last_activity <= p_now - interval '24 hours'
      UNION SELECT owner FROM app.images WHERE expires_at <= p_now AND data <> ''
      UNION SELECT owner FROM app.memory_candidates WHERE expires_at <= p_now AND text <> ''
      UNION SELECT owner FROM app.memories WHERE expires_at <= p_now
    ) AS due ON s.owner = due.owner
    ORDER BY s.owner FOR UPDATE OF s SKIP LOCKED
  LOOP
    FOR expired_id IN
      SELECT id FROM app.interactions WHERE owner = expired_owner
        AND state IN ('open', 'awaiting_image') AND last_activity <= p_now - interval '24 hours'
    LOOP
      PERFORM app.clear_interaction(expired_owner, expired_id, 'expired');
    END LOOP;
    UPDATE app.images SET data = '' WHERE owner = expired_owner AND expires_at <= p_now AND data <> '';
    UPDATE app.memory_candidates SET text = ''
      WHERE owner = expired_owner AND expires_at <= p_now AND text <> '';
    PERFORM app.redact_invalid_memory_turns(expired_owner, p_now);
    DELETE FROM app.memories WHERE owner = expired_owner AND expires_at <= p_now;
  END LOOP;
END;
$$;

SELECT app.redact_invalid_memory_turns(revisits.owner, statement_timestamp())
FROM (
  SELECT DISTINCT t.owner FROM app.turns AS t JOIN app.turn_memories AS d ON d.turn_id = t.id
) AS revisits;

REVOKE ALL ON FUNCTION app.redact_invalid_memory_turns(text, timestamptz) FROM PUBLIC;
REVOKE ALL ON FUNCTION app.clear_interaction(text, uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION app.purge_expired(timestamptz) FROM PUBLIC;

CREATE TABLE app.model_settings (
  owner text PRIMARY KEY REFERENCES app.sessions (owner) ON DELETE CASCADE,
  endpoint text NOT NULL CHECK (char_length(endpoint) BETWEEN 1 AND 512),
  api_key text NOT NULL CHECK (char_length(api_key) BETWEEN 1 AND 1024),
  model text NOT NULL CHECK (char_length(model) BETWEEN 1 AND 128),
  image_enabled boolean NOT NULL DEFAULT false
);

ALTER TABLE app.recommendations ADD COLUMN recommendation_seq bigint GENERATED ALWAYS AS IDENTITY;
CREATE INDEX recommendations_owner_scene_recent_idx
  ON app.recommendations (owner, scene, created_at DESC, recommendation_seq DESC);

ALTER TABLE app.memories ADD COLUMN topic_id text;
ALTER TABLE app.memory_candidates ADD COLUMN topic_id text;
CREATE INDEX memories_owner_topic_idx ON app.memories (owner, topic_id, expires_at);

INSERT INTO app.turn_memories (turn_id, memory_id, version)
SELECT c.turn_id, m.id, 1 FROM app.memories m
JOIN app.memory_candidates c ON c.id = m.candidate_id AND c.owner = m.owner
ON CONFLICT DO NOTHING;
SELECT app.redact_invalid_memory_turns(owner, statement_timestamp())
FROM (SELECT DISTINCT owner FROM app.memories) AS owners;

CREATE TABLE app.interaction_requests (
  owner text NOT NULL REFERENCES app.sessions (owner),
  scope text NOT NULL,
  request_id uuid NOT NULL,
  payload_hash text NOT NULL,
  claim_id uuid NOT NULL,
  expires_at timestamptz NOT NULL,
  PRIMARY KEY (owner, scope, request_id)
);
CREATE INDEX interaction_requests_expiry_idx ON app.interaction_requests (expires_at);

COMMIT;

SELECT current_database() AS database_name,
       current_user AS role_name,
       count(*) AS app_tables
FROM information_schema.tables
WHERE table_schema = 'app' AND table_type = 'BASE TABLE';

SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'app' AND table_type = 'BASE TABLE'
ORDER BY table_name;
