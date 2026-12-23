import { Router } from "express";
import { z } from "zod";

import { prisma } from "../../config/prisma.js";
import { authenticate } from "../../middlewares/auth.middleware.js";

const router = Router();

const profileUpdateSchema = z.object({
  city: z.string().trim().min(2).max(100).optional(),

  diet: z.enum([
    "veg",
    "jain",
    "eggetarian",
    "nonveg",
  ]).optional(),

  defaultBudget: z.number().nonnegative().max(1000000).optional(),

  allergens: z.array(
    z.string().trim().min(1).max(100)
  ).max(50).optional(),
}).refine(
  (data) => Object.keys(data).length > 0,
  { message: "At least one profile field is required" },
);

// GET /api/profile
router.get("/", authenticate, async (req, res) => {
  const userId = req.user?.id;

  if (!userId) {
    res.status(401).json({
      success: false,
      error: {
        code: "UNAUTHORIZED",
        message: "Authentication required",
      },
    });
    return;
  }

  try {
    const [user, allergens, defaultAddress] = await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          name: true,
          email: true,
          profile: true,
        },
      }),

      prisma.userAllergen.findMany({
        where: { userId },
        select: { allergen: true },
      }),

      prisma.userAddress.findFirst({
        where: {
          userId,
          isDefault: true,
        },
      }),
    ]);

    if (!user) {
      res.status(404).json({
        success: false,
        error: {
          code: "USER_NOT_FOUND",
          message: "User not found",
        },
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: {
        user,
        allergens: allergens.map((item) => item.allergen),
        default_address: defaultAddress,
      },
    });
  } catch (error) {
    console.error("Profile retrieval error:", error);

    res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "Could not retrieve profile",
      },
    });
  }
});

// PATCH /api/profile
router.patch("/", authenticate, async (req, res) => {
  const userId = req.user?.id;

  if (!userId) {
    res.status(401).json({
      success: false,
      error: {
        code: "UNAUTHORIZED",
        message: "Authentication required",
      },
    });
    return;
  }

  const validation = profileUpdateSchema.safeParse(req.body);

  if (!validation.success) {
    res.status(400).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid profile details",
        details: validation.error.issues,
      },
    });
    return;
  }

  const data = validation.data;

  try {
    await prisma.$transaction(async (tx) => {
      if (
        data.city !== undefined ||
        data.diet !== undefined ||
        data.defaultBudget !== undefined
      ) {
        const existingProfile = await tx.userProfile.findUnique({
          where: { userId },
        });

        if (!existingProfile) {
          if (
            data.city === undefined ||
            data.diet === undefined ||
            data.defaultBudget === undefined
          ) {
            throw new Error("PROFILE_CREATION_REQUIRES_ALL_FIELDS");
          }

          await tx.userProfile.create({
            data: {
              userId,
              city: data.city,
              diet: data.diet,
              defaultBudget: data.defaultBudget,
            },
          });
        } else {
          await tx.userProfile.update({
            where: { userId },
            data: {
              ...(data.city !== undefined && { city: data.city }),
              ...(data.diet !== undefined && { diet: data.diet }),
              ...(data.defaultBudget !== undefined && {
                defaultBudget: data.defaultBudget,
              }),
            },
          });
        }
      }

      if (data.allergens !== undefined) {
        const normalizedAllergens = [
          ...new Set(
            data.allergens.map((item) => item.trim().toLowerCase()),
          ),
        ];

        await tx.userAllergen.deleteMany({
          where: { userId },
        });

        if (normalizedAllergens.length > 0) {
          await tx.userAllergen.createMany({
            data: normalizedAllergens.map((allergen) => ({
              userId,
              allergen,
            })),
          });
        }
      }
    });

    const [profile, allergens] = await Promise.all([
      prisma.userProfile.findUnique({
        where: { userId },
      }),
      prisma.userAllergen.findMany({
        where: { userId },
        select: { allergen: true },
      }),
    ]);

    res.status(200).json({
      success: true,
      data: {
        profile,
        allergens: allergens.map((item) => item.allergen),
      },
    });
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "PROFILE_CREATION_REQUIRES_ALL_FIELDS"
    ) {
      res.status(400).json({
        success: false,
        error: {
          code: "PROFILE_INCOMPLETE",
          message: "City, diet and defaultBudget are required when creating a profile",
        },
      });
      return;
    }

    console.error("Profile update error:", error);

    res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "Could not update profile",
      },
    });
  }
});

export default router;
