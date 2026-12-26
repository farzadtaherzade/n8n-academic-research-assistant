BEGIN;
CREATE TABLE IF NOT EXISTS settings (
 owner text PRIMARY KEY, lang text, state jsonb DEFAULT '{}', last_update bigint
);
CREATE TABLE IF NOT EXISTS bot_updates (
 id bigint PRIMARY KEY, received timestamptz DEFAULT now()
);
CREATE TABLE IF NOT EXISTS topics (
 id serial PRIMARY KEY, name text NOT NULL, language text NOT NULL, amount int CHECK(amount BETWEEN 1 AND 8),
 destination text CHECK(destination IN ('telegram','bale','both')), active boolean DEFAULT true, deleted boolean DEFAULT false
);
ALTER TABLE topics ADD COLUMN IF NOT EXISTS resources jsonb NOT NULL DEFAULT '{}';
CREATE TABLE IF NOT EXISTS schedules (
 topic int PRIMARY KEY REFERENCES topics, days integer[] NOT NULL CHECK(cardinality(days) IN (1,2,7)),
 at_time time NOT NULL, zone text DEFAULT 'Asia/Tehran', next_at timestamptz NOT NULL
);
CREATE OR REPLACE FUNCTION next_slot(days int[], at_time time, zone text, ref timestamptz DEFAULT now())
RETURNS timestamptz LANGUAGE sql STABLE AS $$
 SELECT min(slot) FROM (
 SELECT d, (d+at_time) AT TIME ZONE zone AS slot FROM
 (SELECT (ref AT TIME ZONE zone)::date+i AS d FROM generate_series(0,7) i) dates
 ) slots WHERE extract(dow FROM d)::int=ANY(days) AND slot>ref;
$$;
CREATE TABLE IF NOT EXISTS runs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), topic int REFERENCES topics, due timestamptz,
 status text DEFAULT 'queued', created timestamptz DEFAULT now(), started timestamptz, finished timestamptz,
 snapshot jsonb, coverage jsonb, execution text, UNIQUE(topic,due)
);
CREATE UNIQUE INDEX IF NOT EXISTS one_running ON runs(topic) WHERE status='running';
CREATE TABLE IF NOT EXISTS articles (
 key text PRIMARY KEY, title text, url text, doi text
);
CREATE TABLE IF NOT EXISTS run_articles (
 run uuid REFERENCES runs, article text REFERENCES articles, paper jsonb, PRIMARY KEY(run,article)
);
CREATE TABLE IF NOT EXISTS deliveries (
 id serial PRIMARY KEY, run uuid REFERENCES runs, channel text, recipient text,
 messages jsonb NOT NULL, cursor_pos int DEFAULT 0, status text DEFAULT 'pending', attempts int DEFAULT 0,
 next_try timestamptz DEFAULT now(), updated timestamptz DEFAULT now(), UNIQUE(run,channel)
);
CREATE TABLE IF NOT EXISTS delivery_articles (
 delivery int REFERENCES deliveries, article text REFERENCES articles, PRIMARY KEY(delivery,article)
);
COMMIT;
