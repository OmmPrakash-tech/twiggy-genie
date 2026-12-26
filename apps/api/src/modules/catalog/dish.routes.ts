import { Router } from "express";
import { z } from "zod";

import { prisma } from "../../config/prisma.js";

const router = Router();

const dishQuerySchema = z.object({
  search: z.string().trim().min(1).max(100).optional(),

  restaurantId: z.string().trim().min(1).max(50).optional(),

  city: z.string().trim().min(2).max(100).optional(),

  cuisine: z.string().trim().min(2).max(100).optional(),

  category: z.enum([
    "starter",
    "main_course",
    "dessert",
    "snack",
    "beverage",
    "other",
  ]).optional(),

  vegType: z.enum(["veg", "egg", "nonveg"]).optional(),

  jainFriendly: z.enum(["true", "false"]).optional(),

  excludeAllergens: z.string().max(500).optional(),

  minPrice: z.coerce.number().min(0).max(100000).optional(),

  maxPrice: z.coerce.number().min(0).max(100000).optional(),

  maxSpiceLevel: z.coerce.number().int().min(1).max(5).optional(),

  minRating: z.coerce.number().min(0).max(5).optional(),

  sortBy: z.enum(["price", "rating", "name"]).default("rating"),

  page: z.coerce.number().int().min(1).default(1),

  limit: z.coerce.number().int().min(1).max(100).default(20),
}).refine(
  (data) =>
    data.minPrice === undefined ||
    data.maxPrice === undefined ||
    data.minPrice <= data.maxPrice,
  {
    message: "minPrice cannot exceed maxPrice",
    path: ["minPrice"],
  },
);

// GET /api/dishes
router.get("/", async (req, res) => {
  const validation = dishQuerySchema.safeParse(req.query);

  if (!validation.success) {
    return res.status(400).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid dish filters",
        details: validation.error.issues,
      },
    });
  }

  const {
    search,
    restaurantId,
    city,
    cuisine,
    category,
    vegType,
    jainFriendly,
    excludeAllergens,
    minPrice,
    maxPrice,
    maxSpiceLevel,
    minRating,
    sortBy,
    page,
    limit,
  } = validation.data;

  try {
    const allergenList = excludeAllergens
      ? [...new Set(
          excludeAllergens
            .split(",")
            .map((item) => item.trim().toLowerCase())
            .filter(Boolean),
        )]
      : [];

    const where = {
      isAvailable: true,

      ...(restaurantId && { restaurantId }),

      ...(category && { category }),

      ...(vegType && { vegType }),

      ...(jainFriendly !== undefined && {
        jainFriendly: jainFriendly === "true",
      }),

      ...(minPrice !== undefined || maxPrice !== undefined
        ? {
            price: {
              ...(minPrice !== undefined && { gte: minPrice }),
              ...(maxPrice !== undefined && { lte: maxPrice }),
            },
          }
        : {}),

      ...(maxSpiceLevel !== undefined && {
        spiceLevel: { lte: maxSpiceLevel },
      }),

      ...(minRating !== undefined && {
        rating: { gte: minRating },
      }),

      ...(search && {
        name: {
          contains: search,
          mode: "insensitive" as const,
        },
      }),

      ...(allergenList.length > 0 && {
        allergens: {
          none: {
            allergen: {
              in: allergenList,
            },
          },
        },
      }),

      restaurant: {
        is: {
          isOpen: true,

          ...(city && {
            city: {
              equals: city,
              mode: "insensitive" as const,
            },
          }),

          ...(cuisine && {
            cuisine: {
              equals: cuisine,
              mode: "insensitive" as const,
            },
          }),
        },
      },
    };

    const orderBy =
      sortBy === "price"
        ? { price: "asc" as const }
        : sortBy === "name"
          ? { name: "asc" as const }
          : [{ rating: "desc" as const }, { name: "asc" as const }];

    const [dishes, total] = await prisma.$transaction([
      prisma.dish.findMany({
        where,
        include: {
          restaurant: {
            select: {
              id: true,
              name: true,
              city: true,
              cuisine: true,
              isOpen: true,
            },
          },
          allergens: {
            select: {
              allergen: true,
            },
          },
        },
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
      }),

      prisma.dish.count({ where }),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        dishes,
        appliedFilters: {
          search: search ?? null,
          restaurantId: restaurantId ?? null,
          city: city ?? null,
          cuisine: cuisine ?? null,
          category: category ?? null,
          vegType: vegType ?? null,
          jainFriendly: jainFriendly ?? null,
          excludeAllergens: allergenList,
          minPrice: minPrice ?? null,
          maxPrice: maxPrice ?? null,
          maxSpiceLevel: maxSpiceLevel ?? null,
          minRating: minRating ?? null,
        },
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
          hasNextPage: page * limit < total,
          hasPreviousPage: page > 1,
        },
      },
    });
  } catch (error) {
    console.error("Dish retrieval error:", error);

    return res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "Could not retrieve dishes",
      },
    });
  }
});

export default router;
