import { Router } from "express";
import { z } from "zod";

import { prisma } from "../../config/prisma.js";
import { authenticate } from "../../middlewares/auth.middleware.js";

const router = Router();

const addressSchema = z.object({
  label: z.string().trim().min(1).max(50).optional(),
  addressLine: z.string().trim().min(5).max(1000),
  city: z.string().trim().min(2).max(100),
  latitude: z.number().finite().min(-90).max(90).optional(),
  longitude: z.number().finite().min(-180).max(180).optional(),
  isDefault: z.boolean().optional(),
});

const addressUpdateSchema = addressSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  { message: "At least one field must be provided" },
);

// GET /api/addresses
router.get("/", authenticate, async (req, res) => {
  try {
    const addresses = await prisma.userAddress.findMany({
      where: { userId: req.user!.id },
      orderBy: [
        { isDefault: "desc" },
        { createdAt: "desc" },
      ],
    });

    return res.status(200).json({
      success: true,
      data: { addresses },
    });
  } catch (error) {
    console.error("Address retrieval error:", error);

    return res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "Could not retrieve addresses",
      },
    });
  }
});

// POST /api/addresses
router.post("/", authenticate, async (req, res) => {
  const validation = addressSchema.safeParse(req.body);

  if (!validation.success) {
    return res.status(400).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid address details",
        details: validation.error.issues,
      },
    });
  }

  const userId = req.user!.id;
  const data = validation.data;

  try {
    const address = await prisma.$transaction(async (tx) => {
      const existingCount = await tx.userAddress.count({
        where: { userId },
      });

      const shouldBeDefault = data.isDefault ?? existingCount === 0;

      if (shouldBeDefault) {
        await tx.userAddress.updateMany({
          where: { userId, isDefault: true },
          data: { isDefault: false },
        });
      }

      return tx.userAddress.create({
        data: {
          userId,
          label: data.label,
          addressLine: data.addressLine,
          city: data.city,
          latitude: data.latitude,
          longitude: data.longitude,
          isDefault: shouldBeDefault,
        },
      });
    }, {
      maxWait: 10000,
      timeout: 20000,
    });

    return res.status(201).json({
      success: true,
      data: { address },
    });
  } catch (error) {
    console.error("Address creation error:", error);

    return res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "Could not create address",
      },
    });
  }
});

// PATCH /api/addresses/:id
router.patch("/:id", authenticate, async (req, res) => {
  const validation = addressUpdateSchema.safeParse(req.body);

  if (!validation.success) {
    return res.status(400).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid address details",
        details: validation.error.issues,
      },
    });
  }

  const userId = req.user!.id;
  const addressId = String(req.params.id ?? "");
  const data = validation.data;

  try {
    const address = await prisma.$transaction(async (tx) => {
      const existing = await tx.userAddress.findFirst({
        where: { id: addressId, userId },
      });

      if (!existing) {
        return null;
      }

      if (data.isDefault === true) {
        await tx.userAddress.updateMany({
          where: { userId, isDefault: true },
          data: { isDefault: false },
        });
      }

      return tx.userAddress.update({
        where: { id: addressId },
        data,
      });
    });

    if (!address) {
      return res.status(404).json({
        success: false,
        error: {
          code: "ADDRESS_NOT_FOUND",
          message: "Address not found",
        },
      });
    }

    return res.status(200).json({
      success: true,
      data: { address },
    });
  } catch (error) {
    console.error("Address update error:", error);

    return res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "Could not update address",
      },
    });
  }
});

// DELETE /api/addresses/:id
router.delete("/:id", authenticate, async (req, res) => {
  const userId = req.user!.id;
  const addressId = String(req.params.id ?? "");

  try {
    const result = await prisma.userAddress.deleteMany({
      where: {
        id: addressId,
        userId,
      },
    });

    if (result.count === 0) {
      return res.status(404).json({
        success: false,
        error: {
          code: "ADDRESS_NOT_FOUND",
          message: "Address not found",
        },
      });
    }

    return res.status(200).json({
      success: true,
      data: {
        message: "Address deleted successfully",
      },
    });
  } catch (error) {
    console.error("Address deletion error:", error);

    return res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "Could not delete address",
      },
    });
  }
});

export default router;
