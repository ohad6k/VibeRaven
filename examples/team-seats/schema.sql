-- Standalone example. Apply only to a fresh disposable database.
CREATE ROLE seat_app NOLOGIN;
CREATE SCHEMA seats;
CREATE TABLE seats.teams (
  team_id integer PRIMARY KEY,
  available integer NOT NULL CHECK (available >= 0)
);
CREATE TABLE seats.members (
  team_id integer NOT NULL REFERENCES seats.teams,
  member_id integer NOT NULL,
  PRIMARY KEY (team_id, member_id)
);
ALTER TABLE seats.teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE seats.members ENABLE ROW LEVEL SECURITY;
CREATE POLICY my_teams ON seats.teams TO seat_app
  USING (team_id = nullif(current_setting('app.team_id',true), '')::integer);
CREATE POLICY my_members ON seats.members TO seat_app
  USING (team_id = nullif(current_setting('app.team_id',true), '')::integer);
GRANT USAGE ON SCHEMA seats TO seat_app;
GRANT SELECT, UPDATE (available) ON seats.teams TO seat_app;
GRANT SELECT, INSERT ON seats.members TO seat_app;
