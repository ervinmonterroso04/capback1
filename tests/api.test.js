import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import app from "#app";
import db from "#db/client";

// Unique names so the tests can run against a seeded dev database.
const suffix = Date.now().toString(36);
const alice = { username: `alice_${suffix}`, email: `alice_${suffix}@test.dev`, password: "password1" };
const bob = { username: `bob_${suffix}`, email: `bob_${suffix}@test.dev`, password: "password2" };
let aliceToken, bobToken, recipeId;

const recipe = {
  title: "Test Toast",
  description: "Toast, but tested.",
  prep_minutes: 1,
  cook_minutes: 3,
  servings: 1,
  ingredients: [{ quantity: 1, unit: "slice", name: "bread" }, { name: "butter" }],
  steps: [{ instruction: "Toast the bread." }, { instruction: "Butter it." }],
};

beforeAll(async () => {
  await db.connect();
});

afterAll(async () => {
  await db.query("DELETE FROM users WHERE username IN ($1, $2)", [alice.username, bob.username]);
  await db.end();
});

describe("F1: accounts", () => {
  it("registers a new user and returns a token", async () => {
    const res = await request(app).post("/users/register").send(alice);
    expect(res.status).toBe(201);
    aliceToken = res.text;
    bobToken = (await request(app).post("/users/register").send(bob)).text;
  });

  it("rejects a duplicate username with a readable message", async () => {
    const res = await request(app).post("/users/register").send({ ...alice, email: "other@test.dev" });
    expect(res.status).toBe(400);
    expect(res.text).toBe("That username is already taken.");
  });

  it("rejects a short password", async () => {
    const res = await request(app).post("/users/register").send({ ...alice, username: `x_${suffix}`, password: "short" });
    expect(res.status).toBe(400);
  });

  it("logs in with a username or an email", async () => {
    expect((await request(app).post("/users/login").send({ username: alice.username, password: alice.password })).status).toBe(200);
    expect((await request(app).post("/users/login").send({ username: alice.email, password: alice.password })).status).toBe(200);
  });

  it("does not say which credential was wrong", async () => {
    const res = await request(app).post("/users/login").send({ username: alice.username, password: "nope" });
    expect(res.status).toBe(401);
    expect(res.text).toBe("Invalid credentials.");
  });

  it("returns the current user without the password", async () => {
    const res = await request(app).get("/users/me").set("Authorization", `Bearer ${aliceToken}`);
    expect(res.status).toBe(200);
    expect(res.body.username).toBe(alice.username);
    expect(res.body.password).toBeUndefined();
  });

  it("requires a token for /users/me", async () => {
    expect((await request(app).get("/users/me")).status).toBe(401);
  });
});

describe("F2: recipes", () => {
  it("requires login to create", async () => {
    expect((await request(app).post("/recipes").send(recipe)).status).toBe(401);
  });

  it("validates required fields", async () => {
    const res = await request(app).post("/recipes").set("Authorization", `Bearer ${aliceToken}`).send({ ...recipe, title: "", steps: [] });
    expect(res.status).toBe(400);
    expect(res.text).toContain("Title is required.");
    expect(res.text).toContain("Add at least one step.");
  });

  it("creates a recipe with ordered ingredients and steps", async () => {
    const res = await request(app).post("/recipes").set("Authorization", `Bearer ${aliceToken}`).send(recipe);
    expect(res.status).toBe(201);
    recipeId = res.body.id;
    expect(res.body.author_username).toBe(alice.username);
    expect(res.body.ingredients.map((i) => i.name)).toEqual(["bread", "butter"]);
    expect(res.body.steps.map((s) => s.step_number)).toEqual([1, 2]);
  });

  it("lists it first on the home page", async () => {
    const res = await request(app).get("/recipes");
    expect(res.status).toBe(200);
    expect(res.body.recipes[0].id).toBe(recipeId);
    expect(res.body.recipes.length).toBeLessThanOrEqual(12);
  });

  it("shows it on the author's profile", async () => {
    const { body: me } = await request(app).get("/users/me").set("Authorization", `Bearer ${aliceToken}`);
    const res = await request(app).get(`/users/${me.id}`);
    expect(res.body.recipes.map((r) => r.id)).toContain(recipeId);
    expect(res.body.email).toBeUndefined();
  });

  it("forbids other users from editing or deleting it", async () => {
    const auth = `Bearer ${bobToken}`;
    expect((await request(app).put(`/recipes/${recipeId}`).set("Authorization", auth).send(recipe)).status).toBe(403);
    expect((await request(app).delete(`/recipes/${recipeId}`).set("Authorization", auth)).status).toBe(403);
  });

  it("lets the author replace it", async () => {
    const res = await request(app)
      .put(`/recipes/${recipeId}`)
      .set("Authorization", `Bearer ${aliceToken}`)
      .send({ ...recipe, title: "Better Toast", steps: [{ instruction: "Toast and butter." }] });
    expect(res.status).toBe(200);
    expect(res.body.title).toBe("Better Toast");
    expect(res.body.steps).toHaveLength(1);
  });

  it("lets the author delete it, then 404s", async () => {
    expect((await request(app).delete(`/recipes/${recipeId}`).set("Authorization", `Bearer ${aliceToken}`)).status).toBe(204);
    expect((await request(app).get(`/recipes/${recipeId}`)).status).toBe(404);
  });

  it("404s on a non-numeric id", async () => {
    expect((await request(app).get("/recipes/abc")).status).toBe(404);
  });
});
