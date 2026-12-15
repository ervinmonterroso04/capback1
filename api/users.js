import express from "express";
const router = express.Router();
export default router;

import {
  createUser,
  getUserByCredentials,
  getUserById,
  getUserByUsername,
} from "#db/queries/users";
import { getRecipes } from "#db/queries/recipes";
import requireBody from "#middleware/requireBody";
import requireUser from "#middleware/requireUser";
import { createToken } from "#utils/jwt";

/** Username and password used by the "Log in as Demo user" button. */
export const DEMO_USERNAME = "demo";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router
  .route("/register")
  .post(requireBody(["username", "email", "password"]), async (req, res) => {
    const username = String(req.body.username).trim();
    const email = String(req.body.email).trim();
    const { password } = req.body;

    if (!/^[A-Za-z0-9_]{3,30}$/.test(username))
      return res
        .status(400)
        .send("Username must be 3-30 letters, numbers or underscores.");
    if (!EMAIL_PATTERN.test(email))
      return res.status(400).send("Please enter a valid email address.");
    if (String(password).length < 8)
      return res.status(400).send("Password must be at least 8 characters.");

    const user = await createUser(username, email, password);
    const token = await createToken({ id: user.id });
    res.status(201).send(token);
  });

router
  .route("/login")
  .post(requireBody(["username", "password"]), async (req, res) => {
    const { username, password } = req.body;
    const user = await getUserByCredentials(String(username).trim(), password);
    if (!user) return res.status(401).send("Invalid credentials.");

    const token = await createToken({ id: user.id });
    res.send(token);
  });

router.route("/demo").post(async (req, res) => {
  const user = await getUserByUsername(DEMO_USERNAME);
  if (!user) return res.status(404).send("The demo user has not been seeded.");

  const token = await createToken({ id: user.id });
  res.send(token);
});

/** The logged-in user's own account. */
router.route("/me").get(requireUser, (req, res) => {
  const { password: _password, ...user } = req.user;
  res.send(user);
});

/** Public profile plus a page of that user's recipes. */
router.route("/:id").get(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(404).send("User not found.");

  const user = await getUserById(id);
  if (!user) return res.status(404).send("User not found.");

  const page = Math.max(1, Number(req.query.page) || 1);
  const { email: _email, ...profile } = user;
  res.send({ ...profile, ...(await getRecipes({ page, userId: id })) });
});
