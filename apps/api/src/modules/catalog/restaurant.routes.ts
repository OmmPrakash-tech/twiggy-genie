import { Router } from "express";
import { z } from "zod";

import { prisma } from "../../config/prisma.js";

const router = Router();

const restaurantQuerySchema = z.object({
  city: z.string().trim().min(2).max(100).optional(),
  cuisine: z.string().trim().min(2).max(100).optional(),
  search: z.string().trim().min(1).max(100).optional(),
  isOpen: z.enum(["true", "false"]).optional(),
  minRating: z.coerce.number().min(0).max(5).optional(),
  priceBand: z.coerce.number().int().min(1).max(4).optional(),
  sortBy: z.enum(["rating", "name"]).default("rating"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

const menuQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

// GET /api/restaurants
router.get("/", async (req, res) => {
  const validation = restaurantQuerySchema.safeParse(req.query);

  if (!validation.success) {
    return res.status(400).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid restaurant filters",
        details: validation.error.issues,
      },
    });
  }

  const {
    city,
    cuisine,
    search,
    isOpen,
    minRating,
    priceBand,
    sortBy,
    page,
    limit,
  } = validation.data;

  try {
    const where = {
      ...(city && {
        city: { equals: city, mode: "insensitive" as const },
      }),
      ...(cuisine && {
        cuisine: { equals: cuisine, mode: "insensitive" as const },
      }),
      ...(isOpen !== undefined && {
        isOpen: isOpen === "true",
      }),
      ...(minRating !== undefined && {
        rating: { gte: minRating },
      }),
      ...(priceBand !== undefined && { priceBand }),
      ...(search && {
        OR: [
          { name: { contains: search, mode: "insensitive" as const } },
          { cuisine: { contains: search, mode: "insensitive" as const } },
          { description: { contains: search, mode: "insensitive" as const } },
        ],
      }),
    };

    const [restaurants, total] = await prisma.$transaction([
      prisma.restaurant.findMany({
        where,
        orderBy:
          sortBy === "rating"
            ? [{ rating: "desc" }, { name: "asc" }]
            : { name: "asc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.restaurant.count({ where }),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        restaurants,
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
    console.error("Restaurant retrieval error:", error);

    return res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "Could not retrieve restaurants",
      },
    });
  }
});

// GET /api/restaurants/:id
router.get("/:id", async (req, res) => {
  const restaurantId = String(req.params.id ?? "").trim();

  if (!restaurantId || restaurantId.length > 50) {
    return res.status(400).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid restaurant ID",
      },
    });
  }

  try {
    const restaurant = await prisma.restaurant.findUnique({
      where: { id: restaurantId },
      include: {
        _count: {
          select: { dishes: true },
        },
      },
    });

    if (!restaurant) {
      return res.status(404).json({
        success: false,
        error: {
          code: "RESTAURANT_NOT_FOUND",
          message: "Restaurant not found",
        },
      });
    }

    return res.status(200).json({
      success: true,
      data: { restaurant },
    });
  } catch (error) {
    console.error("Restaurant details error:", error);

    return res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "Could not retrieve restaurant details",
      },
    });
  }
});

// GET /api/restaurants/:id/menu
router.get("/:id/menu", async (req, res) => {
  const restaurantId = String(req.params.id ?? "").trim();

  const validation = menuQuerySchema.safeParse(req.query);

  if (!validation.success) {
    return res.status(400).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid menu pagination",
        details: validation.error.issues,
      },
    });
  }

  if (!restaurantId || restaurantId.length > 50) {
    return res.status(400).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid restaurant ID",
      },
    });
  }

  const { page, limit } = validation.data;

  try {
    const restaurant = await prisma.restaurant.findUnique({
      where: { id: restaurantId },
      select: {
        id: true,
        name: true,
        city: true,
        cuisine: true,
        isOpen: true,
      },
    });

    if (!restaurant) {
      return res.status(404).json({
        success: false,
        error: {
          code: "RESTAURANT_NOT_FOUND",
          message: "Restaurant not found",
        },
      });
    }

    const where = {
      restaurantId,
      isAvailable: true,
    };

    const [dishes, total] = await prisma.$transaction([
      prisma.dish.findMany({
        where,
        include: {
          allergens: {
            select: { allergen: true },
          },
        },
        orderBy: { name: "asc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.dish.count({ where }),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        restaurant,
        dishes,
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
    console.error("Restaurant menu error:", error);

    return res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "Could not retrieve restaurant menu",
      },
    });
  }
});

export default router;
