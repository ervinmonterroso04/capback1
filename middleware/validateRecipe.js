/**
 * Checks a recipe body and cleans it into the shape the queries expect.
 * Sends 400 with a readable message when something is wrong.
 */
export default function validateRecipe(req, res, next) {
  const body = req.body ?? {};
  const errors = [];

  const title = typeof body.title === "string" ? body.title.trim() : "";
  if (!title) errors.push("Title is required.");
  else if (title.length > 100) errors.push("Title must be 100 characters or less.");

  const toWhole = (value, min, label) => {
    const n = Number(value);
    if (value === "" || value === null || value === undefined || !Number.isInteger(n) || n < min) {
      errors.push(`${label} must be a whole number of at least ${min}.`);
      return null;
    }
    return n;
  };
  const prep_minutes = toWhole(body.prep_minutes, 0, "Prep time");
  const cook_minutes = toWhole(body.cook_minutes, 0, "Cook time");
  const servings = toWhole(body.servings, 1, "Servings");

  const ingredients = (Array.isArray(body.ingredients) ? body.ingredients : [])
    .map((ing) => ({
      name: String(ing?.name ?? "").trim(),
      quantity:
        ing?.quantity === "" || ing?.quantity === null || ing?.quantity === undefined
          ? null
          : Number(ing.quantity),
      unit: String(ing?.unit ?? "").trim(),
    }))
    .filter((ing) => ing.name);
  if (ingredients.length === 0) errors.push("Add at least one ingredient.");
  if (ingredients.some((ing) => ing.quantity !== null && !(ing.quantity >= 0)))
    errors.push("Ingredient quantities must be positive numbers.");

  const steps = (Array.isArray(body.steps) ? body.steps : [])
    .map((step) => ({
      instruction: String(
        typeof step === "string" ? step : (step?.instruction ?? ""),
      ).trim(),
    }))
    .filter((step) => step.instruction);
  if (steps.length === 0) errors.push("Add at least one step.");

  if (errors.length) return res.status(400).send(errors.join(" "));

  req.recipe = {
    title,
    description: String(body.description ?? "").trim(),
    image_url: String(body.image_url ?? "").trim(),
    prep_minutes,
    cook_minutes,
    servings,
    ingredients,
    steps,
  };
  next();
}
