import db from "#db/client";

export const PAGE_SIZE = 12;

/** Card-sized fields plus the author's username, for lists and grids. */
const CARD_SELECT = `
  SELECT
    r.id, r.title, r.description, r.image_url,
    r.prep_minutes, r.cook_minutes, r.servings, r.created_at,
    u.id AS author_id, u.username AS author_username
  FROM recipes r
  JOIN users u ON u.id = r.user_id
`;

/** Newest recipes first, paginated. Optionally limited to one author. */
export async function getRecipes({ page = 1, userId } = {}) {
  const offset = (page - 1) * PAGE_SIZE;
  const where = userId ? "WHERE r.user_id = $3" : "";
  const params = userId ? [PAGE_SIZE, offset, userId] : [PAGE_SIZE, offset];

  const { rows: recipes } = await db.query(
    `${CARD_SELECT} ${where} ORDER BY r.created_at DESC, r.id DESC LIMIT $1 OFFSET $2`,
    params,
  );
  const {
    rows: [{ count }],
  } = await db.query(
    `SELECT count(*)::int AS count FROM recipes r ${userId ? "WHERE r.user_id = $1" : ""}`,
    userId ? [userId] : [],
  );
  return {
    recipes,
    page,
    totalPages: Math.max(1, Math.ceil(count / PAGE_SIZE)),
    total: count,
  };
}

/** One recipe with its ordered ingredients and steps, or undefined. */
export async function getRecipeById(id) {
  const {
    rows: [recipe],
  } = await db.query(`${CARD_SELECT} WHERE r.id = $1`, [id]);
  if (!recipe) return undefined;

  const { rows: ingredients } = await db.query(
    `SELECT id, position, name, quantity::float AS quantity, unit
     FROM ingredients WHERE recipe_id = $1 ORDER BY position`,
    [id],
  );
  const { rows: steps } = await db.query(
    `SELECT id, step_number, instruction
     FROM steps WHERE recipe_id = $1 ORDER BY step_number`,
    [id],
  );
  return { ...recipe, ingredients, steps };
}

/** Only the owner column, for permission checks. */
export async function getRecipeOwnerId(id) {
  const {
    rows: [row],
  } = await db.query(`SELECT user_id FROM recipes WHERE id = $1`, [id]);
  return row?.user_id;
}

async function insertChildren(recipeId, ingredients, steps) {
  for (const [i, ing] of ingredients.entries()) {
    await db.query(
      `INSERT INTO ingredients (recipe_id, position, name, quantity, unit)
       VALUES ($1, $2, $3, $4, $5)`,
      [recipeId, i + 1, ing.name, ing.quantity ?? null, ing.unit || null],
    );
  }
  for (const [i, step] of steps.entries()) {
    await db.query(
      `INSERT INTO steps (recipe_id, step_number, instruction)
       VALUES ($1, $2, $3)`,
      [recipeId, i + 1, step.instruction],
    );
  }
}

/** Runs fn inside a transaction, rolling back on any error. */
async function transaction(fn) {
  await db.query("BEGIN");
  try {
    const result = await fn();
    await db.query("COMMIT");
    return result;
  } catch (e) {
    await db.query("ROLLBACK");
    throw e;
  }
}

/** Creates a recipe plus its ingredients and steps in one transaction. */
export async function createRecipe(userId, recipe) {
  return transaction(async () => {
    const {
      rows: [{ id }],
    } = await db.query(
      `INSERT INTO recipes
        (user_id, title, description, image_url, prep_minutes, cook_minutes, servings)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id`,
      [
        userId,
        recipe.title,
        recipe.description || null,
        recipe.image_url || null,
        recipe.prep_minutes,
        recipe.cook_minutes,
        recipe.servings,
      ],
    );
    await insertChildren(id, recipe.ingredients, recipe.steps);
    return id;
  });
}

/** Replaces a recipe and all of its child rows in one transaction. */
export async function updateRecipe(id, recipe) {
  return transaction(async () => {
    await db.query(
      `UPDATE recipes SET
        title = $2, description = $3, image_url = $4,
        prep_minutes = $5, cook_minutes = $6, servings = $7,
        updated_at = now()
       WHERE id = $1`,
      [
        id,
        recipe.title,
        recipe.description || null,
        recipe.image_url || null,
        recipe.prep_minutes,
        recipe.cook_minutes,
        recipe.servings,
      ],
    );
    await db.query(`DELETE FROM ingredients WHERE recipe_id = $1`, [id]);
    await db.query(`DELETE FROM steps WHERE recipe_id = $1`, [id]);
    await insertChildren(id, recipe.ingredients, recipe.steps);
    return id;
  });
}

/** Deletes a recipe; ingredients and steps cascade. */
export async function deleteRecipe(id) {
  await db.query(`DELETE FROM recipes WHERE id = $1`, [id]);
}
