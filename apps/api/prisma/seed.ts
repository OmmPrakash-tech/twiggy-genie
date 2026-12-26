import "dotenv/config";

import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { PrismaClient } from "../generated/prisma/client";

const prisma = new PrismaClient();

interface RestaurantData {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description: string;
  lat: number;
  lng: number;
  rating: number;
  open_hours: string;
  is_open: boolean;
  price_band: number;
}

interface DishData {
  id: string;
  restaurant_id: string;
  name: string;
  category:
    | "starter"
    | "main_course"
    | "dessert"
    | "snack"
    | "beverage"
    | "other";
  veg_type: string;
  jain_friendly: boolean;
  spice_level: number;
  allergens: string[];
  price: number;
  prep_minutes: number;
  rating: number;
}

const DATASET_DIR = resolve(process.cwd(), "../../dataset");

async function loadJson<T>(filename: string): Promise<T> {
  const filePath = resolve(DATASET_DIR, filename);
  const content = await readFile(filePath, "utf-8");

  // Remove UTF-8 BOM if present before parsing JSON.
  const cleanContent = content.replace(/^\uFEFF/, "");

  return JSON.parse(cleanContent) as T;
}

async function main() {
  console.log("Starting Twiggy Genie dataset seeding...");

  const restaurants = await loadJson<RestaurantData[]>(
    "restaurants.json"
  );

  const dishes = await loadJson<DishData[]>("dishes.json");

  // Validate dataset before writing to the database.
  if (restaurants.length !== 120) {
    throw new Error(`Expected 120 restaurants, found ${restaurants.length}`);
  }

  if (dishes.length !== 3000) {
    throw new Error(`Expected 3000 dishes, found ${dishes.length}`);
  }

  const restaurantIds = new Set(restaurants.map((r) => r.id));
  const dishIds = new Set<string>();
  const validCategories = [
    "starter",
    "main_course",
    "dessert",
    "snack",
    "beverage",
    "other",
  ] as const;

  for (const dish of dishes) {
    if (!restaurantIds.has(dish.restaurant_id)) {
      throw new Error(
        `Unknown restaurant ${dish.restaurant_id} referenced by ${dish.id}`
      );
    }

    if (dishIds.has(dish.id)) {
      throw new Error(`Duplicate dish ID: ${dish.id}`);
    }

    if (
      !validCategories.includes(
        dish.category as (typeof validCategories)[number],
      )
    ) {
      throw new Error(
        `Invalid category "${dish.category}" for dish ${dish.id}`
      );
    }

    dishIds.add(dish.id);

    if (!Array.isArray(dish.allergens)) {
      throw new Error(`Invalid allergens array for dish ${dish.id}`);
    }
  }

  if (new Set(restaurants.map((r) => r.id)).size !== restaurants.length) {
    throw new Error("Duplicate restaurant IDs detected");
  }

  console.log("Dataset validation passed.");

  // Seed restaurants.
  console.log("Seeding restaurants...");

  for (const restaurant of restaurants) {
    await prisma.restaurant.upsert({
      where: { id: restaurant.id },

      create: {
        id: restaurant.id,
        name: restaurant.name,
        city: restaurant.city,
        cuisine: restaurant.cuisine,
        description: restaurant.description,
        latitude: restaurant.lat,
        longitude: restaurant.lng,
        rating: restaurant.rating,
        openHours: restaurant.open_hours,
        isOpen: restaurant.is_open,
        priceBand: restaurant.price_band,
      },

      update: {
        name: restaurant.name,
        city: restaurant.city,
        cuisine: restaurant.cuisine,
        description: restaurant.description,
        latitude: restaurant.lat,
        longitude: restaurant.lng,
        rating: restaurant.rating,
        openHours: restaurant.open_hours,
        isOpen: restaurant.is_open,
        priceBand: restaurant.price_band,
      },
    });
  }

  console.log(`Restaurants processed: ${restaurants.length}`);

  // Seed dishes in batches.
  console.log("Seeding dishes...");

  const BATCH_SIZE = 100;

  for (let i = 0; i < dishes.length; i += BATCH_SIZE) {
    const batch = dishes.slice(i, i + BATCH_SIZE);

    const operations = batch.map((dish) =>
      prisma.dish.upsert({
        where: { id: dish.id },

        create: {
          id: dish.id,
          restaurantId: dish.restaurant_id,
          name: dish.name,
          category: dish.category,
          vegType: dish.veg_type,
          jainFriendly: dish.jain_friendly,
          spiceLevel: dish.spice_level,
          price: dish.price,
          prepMinutes: dish.prep_minutes,
          rating: dish.rating,

          allergens: {
            create: dish.allergens.map((allergen) => ({
              allergen,
            })),
          },
        },

        update: {
          restaurantId: dish.restaurant_id,
          name: dish.name,
          category: dish.category,
          vegType: dish.veg_type,
          jainFriendly: dish.jain_friendly,
          spiceLevel: dish.spice_level,
          price: dish.price,
          prepMinutes: dish.prep_minutes,
          rating: dish.rating,

          allergens: {
            deleteMany: {},
            create: dish.allergens.map((allergen) => ({
              allergen,
            })),
          },
        },
      })
    );

    await prisma.$transaction(operations);

    console.log(
      `Processed dishes: ${Math.min(i + BATCH_SIZE, dishes.length)}/${dishes.length}`
    );
  }

  console.log("Dataset seeding completed successfully.");
}

main()
  .catch((error) => {
    console.error("Dataset seeding failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
