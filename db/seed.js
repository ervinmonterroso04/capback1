import db from "#db/client";
import { createUser } from "#db/queries/users";
import { createRecipe } from "#db/queries/recipes";
import { DEMO_USERNAME } from "#api/users";

await db.connect();
await seed();
await db.end();
console.log("🌱 Database seeded.");

/** Shorthand: "2 cup flour" style rows -> ingredient objects. */
function ing(quantity, unit, name) {
  return { quantity, unit, name };
}

async function seed() {
  const demo = await createUser(DEMO_USERNAME, "demo@forkful.app", "password");
  const sam = await createUser("chefsam", "sam@example.com", "password");
  const ana = await createUser("cook22", "ana@example.com", "password");

  const recipes = [
    [demo, {
      title: "Lemon Garlic Chicken Thighs",
      description: "Crispy-skinned thighs with a bright pan sauce. Weeknight-friendly.",
      prep_minutes: 10, cook_minutes: 30, servings: 4,
      ingredients: [ing(2, "lb", "bone-in chicken thighs"), ing(4, "clove", "garlic, minced"), ing(1, null, "lemon, juiced"), ing(2, "tbsp", "olive oil"), ing(null, null, "salt and pepper to taste")],
      steps: ["Heat oven to 425°F and pat the chicken dry.", "Sear skin-side down in olive oil until golden, about 8 minutes.", "Flip, add garlic and lemon juice, then roast 20 minutes."],
    }],
    [sam, {
      title: "Classic Buttermilk Pancakes",
      description: "Fluffy diner-style pancakes.",
      prep_minutes: 10, cook_minutes: 15, servings: 4,
      ingredients: [ing(2, "cup", "flour"), ing(2, "tbsp", "sugar"), ing(2, "tsp", "baking powder"), ing(2, "cup", "buttermilk"), ing(2, null, "eggs"), ing(3, "tbsp", "melted butter")],
      steps: ["Whisk the dry ingredients together.", "Whisk buttermilk, eggs and butter, then fold into the dry mix until just combined.", "Cook 1/4 cup scoops on a buttered griddle until bubbles form, then flip."],
    }],
    [ana, {
      title: "Black Bean Tacos",
      description: "Smoky, quick and vegetarian.",
      prep_minutes: 10, cook_minutes: 10, servings: 3,
      ingredients: [ing(1, "can", "black beans, drained"), ing(1, "tsp", "smoked paprika"), ing(1, "tsp", "cumin"), ing(6, null, "corn tortillas"), ing(1, null, "avocado")],
      steps: ["Simmer the beans with the spices and a splash of water for 5 minutes.", "Warm the tortillas in a dry pan.", "Fill with beans and sliced avocado."],
    }],
    [sam, {
      title: "Tomato Basil Pasta",
      description: "Ten ingredients, twenty minutes.",
      prep_minutes: 5, cook_minutes: 20, servings: 4,
      ingredients: [ing(1, "lb", "spaghetti"), ing(1, "pint", "cherry tomatoes"), ing(3, "clove", "garlic"), ing(1, "cup", "fresh basil"), ing(0.5, "cup", "parmesan")],
      steps: ["Boil the pasta in salted water.", "Blister the tomatoes and garlic in olive oil.", "Toss with pasta, basil and parmesan."],
    }],
    [ana, {
      title: "Overnight Oats",
      description: "Make tonight, eat tomorrow.",
      prep_minutes: 5, cook_minutes: 0, servings: 1,
      ingredients: [ing(0.5, "cup", "rolled oats"), ing(0.5, "cup", "milk"), ing(0.25, "cup", "Greek yogurt"), ing(1, "tbsp", "maple syrup")],
      steps: ["Stir everything together in a jar.", "Refrigerate overnight and top with fruit."],
    }],
    [demo, {
      title: "Chocolate Chip Cookies",
      description: "Chewy centers, crisp edges.",
      prep_minutes: 15, cook_minutes: 12, servings: 24,
      ingredients: [ing(2.25, "cup", "flour"), ing(1, "cup", "butter, softened"), ing(0.75, "cup", "brown sugar"), ing(0.5, "cup", "white sugar"), ing(2, null, "eggs"), ing(2, "cup", "chocolate chips")],
      steps: ["Cream the butter and sugars, then beat in the eggs.", "Mix in the flour, then the chocolate chips.", "Bake spoonfuls at 375°F for 10 to 12 minutes."],
    }],
  ];
  // Repeat a few extra so the home page has a second page to paginate to.
  const extras = ["Veggie Fried Rice", "Greek Salad", "Banana Bread", "Beef Chili", "Miso Soup", "Shakshuka", "Caprese Toast", "Peanut Noodles"];
  for (const [i, title] of extras.entries()) {
    recipes.push([[demo, sam, ana][i % 3], {
      title, description: "A simple seeded recipe.", prep_minutes: 10, cook_minutes: 20, servings: 2,
      ingredients: [ing(1, "cup", "main ingredient"), ing(null, null, "salt to taste")],
      steps: ["Prep the ingredients.", "Cook until done and serve."],
    }]);
  }

  // Insert oldest first so the first recipes above show up last on page 1.
  for (const [author, recipe] of recipes.reverse()) {
    await createRecipe(author.id, {
      ...recipe,
      steps: recipe.steps.map((instruction) => ({ instruction })),
    });
  }
}
