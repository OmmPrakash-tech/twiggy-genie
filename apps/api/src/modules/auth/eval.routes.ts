import { Router } from "express";
import { z } from "zod";
import jwt from "jsonwebtoken";

import { prisma } from "../../config/prisma.js";
import { env } from "../../config/env.js";

const router = Router();

const evalTokenSchema = z.object({
  diet: z.enum(["veg", "jain", "eggetarian", "nonveg"]),

  allergens: z.array(
    z.enum([
      "dairy",
      "egg",
      "gluten",
      "peanut",
      "shellfish",
      "soy",
      "tree_nut",
    ]),
  ).max(7),

  city: z.enum([
    "Bengaluru",
    "Chennai",
    "Delhi",
    "Hyderabad",
    "Mumbai",
    "Pune",
  ]),

  budget: z.number().finite().nonnegative().max(1000000),
});

router.post("/token", async (req, res) => {
  const validation = evalTokenSchema.safeParse(req.body);

  if (!validation.success) {
    return res.status(400).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid evaluation token request",
        details: validation.error.issues,
      },
    });
  }

  const { diet, allergens, city, budget } = validation.data;

  try {
    const normalizedAllergens = [...new Set(allergens)];

    // Always create a fresh user for every valid request.
    const user = await prisma.user.create({
      data: {
        profile: {
          create: {
            city,
            diet,
            defaultBudget: budget,
          },
        },
        allergens: {
          create: normalizedAllergens.map((allergen) => ({
            allergen,
          })),
        },
      },
      select: {
        id: true,
      },
    });

    const token = jwt.sign(
      { sub: user.id },
      env.JWT_SECRET,
      {
        algorithm: "HS256",
        issuer: env.JWT_ISSUER,
        audience: env.JWT_AUDIENCE,
        expiresIn: env.JWT_EXPIRES_IN,
      },
    );

    // Competition contract: exact top-level response.
    return res.status(200).json({ token });

  } catch (error) {
    console.error("Evaluation token generation error:", error);

    return res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "Could not generate evaluation token",
      },
    });
  }
});

export default router;
