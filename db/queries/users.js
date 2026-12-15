import db from "#db/client";
import bcrypt from "bcrypt";

/** Columns that are safe to send to the client (never the password hash). */
const PUBLIC_COLUMNS = "id, username, email, bio, avatar_url, created_at";

export async function createUser(username, email, password) {
  const sql = `
  INSERT INTO users
    (username, email, password)
  VALUES
    ($1, $2, $3)
  RETURNING ${PUBLIC_COLUMNS}
  `;
  const hashedPassword = await bcrypt.hash(password, 10);
  const {
    rows: [user],
  } = await db.query(sql, [username, email, hashedPassword]);
  return user;
}

/** Looks a user up by username OR email, then checks the password. */
export async function getUserByCredentials(usernameOrEmail, password) {
  const sql = `
  SELECT *
  FROM users
  WHERE username = $1 OR lower(email) = lower($1)
  `;
  const {
    rows: [user],
  } = await db.query(sql, [usernameOrEmail]);
  if (!user) return null;

  const isValid = await bcrypt.compare(password, user.password);
  if (!isValid) return null;

  delete user.password;
  return user;
}

export async function getUserById(id) {
  const sql = `
  SELECT ${PUBLIC_COLUMNS}
  FROM users
  WHERE id = $1
  `;
  const {
    rows: [user],
  } = await db.query(sql, [id]);
  return user;
}

export async function getUserByUsername(username) {
  const sql = `
  SELECT ${PUBLIC_COLUMNS}
  FROM users
  WHERE username = $1
  `;
  const {
    rows: [user],
  } = await db.query(sql, [username]);
  return user;
}
