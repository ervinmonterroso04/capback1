import express from "express";
const router = express.Router();
export default router;

import {
  createRecipe,
  deleteRecipe,
  getRecipeById,
  getRecipeOwnerId,
  getRecipes,
  updateRecipe,
} from "#db/queries/recipes";
import requireUser from "#middleware/requireUser";
import validateRecipe from "#middleware/validateRecipe";

router
  .route("/")
  .get(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    res.send(await getRecipes({ page }));
  })
  .post(requireUser, validateRecipe, async (req, res) => {
    const id = await createRecipe(req.user.id, req.recipe);
    res.status(201).send(await getRecipeById(id));
  });

/** Loads the recipe id from the URL; 404 if it isn't a real recipe. */
router.param("id", async (req, res, next, id) => {
  const recipeId = Number(id);
  const ownerId = Number.isInteger(recipeId)
    ? await getRecipeOwnerId(recipeId)
    : undefined;
  if (!ownerId) return res.status(404).send("Recipe not found.");
  req.recipeId = recipeId;
  req.recipeOwnerId = ownerId;
  next();
});

/** Only the recipe's author may change or delete it. */
function requireOwner(req, res, next) {
  if (req.user.id !== req.recipeOwnerId)
    return res.status(403).send("You can only change your own recipes.");
  next();
}

router
  .route("/:id")
  .get(async (req, res) => {
    res.send(await getRecipeById(req.recipeId));
  })
  .put(requireUser, requireOwner, validateRecipe, async (req, res) => {
    await updateRecipe(req.recipeId, req.recipe);
    res.send(await getRecipeById(req.recipeId));
  })
  .delete(requireUser, requireOwner, async (req, res) => {
    await deleteRecipe(req.recipeId);
    res.sendStatus(204);
  });
