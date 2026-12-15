DROP TABLE IF EXISTS steps;
DROP TABLE IF EXISTS ingredients;
DROP TABLE IF EXISTS recipes;
DROP TABLE IF EXISTS users;

CREATE TABLE users (
  id serial PRIMARY KEY,
  username varchar(30) NOT NULL UNIQUE,
  email varchar(255) NOT NULL UNIQUE,
  password text NOT NULL,
  bio text,
  avatar_url varchar(500),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE recipes (
  id serial PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title varchar(100) NOT NULL,
  description text,
  image_url varchar(500),
  prep_minutes integer NOT NULL CHECK (prep_minutes >= 0),
  cook_minutes integer NOT NULL CHECK (cook_minutes >= 0),
  servings integer NOT NULL CHECK (servings >= 1),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE ingredients (
  id serial PRIMARY KEY,
  recipe_id integer NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
  position integer NOT NULL,
  name varchar(100) NOT NULL,
  quantity numeric(8,2),
  unit varchar(20),
  UNIQUE (recipe_id, position)
);

CREATE TABLE steps (
  id serial PRIMARY KEY,
  recipe_id integer NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
  step_number integer NOT NULL,
  instruction text NOT NULL,
  UNIQUE (recipe_id, step_number)
);
