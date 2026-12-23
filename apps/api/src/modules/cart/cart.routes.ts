import { Router } from "express";
import { Prisma } from "../../../generated/prisma/client.js";
import { z } from "zod";

import { prisma } from "../../config/prisma.js";
import { authenticate } from "../../middlewares/auth.middleware.js";

const router = Router();

router.use(authenticate);

const addItemSchema = z.object({
  dishId: z.string().trim().min(1).max(50),
  quantity: z.number().int().min(1).max(99).default(1),
});

const updateItemSchema = z.object({
  quantity: z.number().int().min(1).max(99),
});

const decimalZero = () => new Prisma.Decimal(0);

function calculateSubtotal(
  items: Array<{ unitPrice: Prisma.Decimal; quantity: number }>,
) {
  return items.reduce(
    (total, item) =>
      total.plus(item.unitPrice.mul(item.quantity)),
    decimalZero(),
  );
}

function isTransactionConflict(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2034"
  );
}

async function runCartTransaction<T>(
  operation: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await prisma.$transaction(operation, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        maxWait: 10000,
        timeout: 20000,
      });
    } catch (error) {
      if (!isTransactionConflict(error) || attempt === 2) {
        throw error;
      }
    }
  }

  throw new Error("Cart transaction failed");
}

// GET /api/cart
router.get("/", async (req, res) => {
  try {
    const cart = await prisma.cart.findFirst({
      where: {
        userId: req.user!.id,
        status: "ACTIVE",
      },
      orderBy: { createdAt: "desc" },
      include: {
        items: {
          include: {
            dish: {
              include: {
                restaurant: {
                  select: {
                    id: true,
                    name: true,
                    city: true,
                    isOpen: true,
                  },
                },
                allergens: {
                  select: { allergen: true },
                },
              },
            },
          },
          orderBy: { createdAt: "asc" },
        },
      },
    });

    if (!cart) {
      return res.status(200).json({
        success: true,
        data: {
          cart: null,
          subtotal: "0.00",
          itemCount: 0,
        },
      });
    }

    const subtotal = calculateSubtotal(cart.items);

    return res.status(200).json({
      success: true,
      data: {
        cart,
        subtotal: subtotal.toFixed(2),
        itemCount: cart.items.reduce(
          (total, item) => total + item.quantity,
          0,
        ),
      },
    });
  } catch (error) {
    console.error("Cart retrieval error:", error);

    return res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "Could not retrieve cart",
      },
    });
  }
});

// POST /api/cart/items
router.post("/items", async (req, res) => {
  const validation = addItemSchema.safeParse(req.body);

  if (!validation.success) {
    return res.status(400).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid cart item details",
        details: validation.error.issues,
      },
    });
  }

  const userId = req.user!.id;
  const { dishId, quantity } = validation.data;

  try {
    const result = await runCartTransaction(async (tx) => {
      const dish = await tx.dish.findUnique({
        where: { id: dishId },
        include: {
          restaurant: true,
          allergens: true,
        },
      });

      if (!dish) {
        return { error: "DISH_NOT_FOUND" as const };
      }

      if (!dish.isAvailable) {
        return { error: "DISH_UNAVAILABLE" as const };
      }

      if (!dish.restaurant.isOpen) {
        return { error: "RESTAURANT_CLOSED" as const };
      }

      let cart = await tx.cart.findFirst({
        where: {
          userId,
          status: "ACTIVE",
        },
        orderBy: { createdAt: "desc" },
      });

      if (!cart) {
        cart = await tx.cart.create({
          data: { userId },
        });
      }

      const existingItems = await tx.cartItem.findMany({
        where: { cartId: cart.id },
        include: {
          dish: {
            select: { restaurantId: true },
          },
        },
      });

      if (
        existingItems.some(
          (item) => item.dish.restaurantId !== dish.restaurantId,
        )
      ) {
        return { error: "DIFFERENT_RESTAURANT" as const };
      }

      const existingItem = existingItems.find(
        (item) => item.dishId === dishId,
      );

      const newQuantity = existingItem
        ? existingItem.quantity + quantity
        : quantity;

      if (newQuantity > 99) {
        return { error: "QUANTITY_LIMIT_EXCEEDED" as const };
      }

      const item = existingItem
        ? await tx.cartItem.update({
            where: { id: existingItem.id },
            data: { quantity: newQuantity },
          })
        : await tx.cartItem.create({
            data: {
              cartId: cart.id,
              dishId,
              quantity,
              unitPrice: dish.price,
            },
          });

      await tx.cart.update({
        where: { id: cart.id },
        data: { version: { increment: 1 } },
      });

      return { item };
    });

    if ("error" in result && result.error) {
      const errors = {
        DISH_NOT_FOUND: [
          404,
          "DISH_NOT_FOUND",
          "Dish not found",
        ],
        DISH_UNAVAILABLE: [
          409,
          "DISH_UNAVAILABLE",
          "Dish is unavailable",
        ],
        RESTAURANT_CLOSED: [
          409,
          "RESTAURANT_CLOSED",
          "Restaurant is closed",
        ],
        DIFFERENT_RESTAURANT: [
          409,
          "DIFFERENT_RESTAURANT",
          "Clear your cart before adding dishes from another restaurant",
        ],
        QUANTITY_LIMIT_EXCEEDED: [
          400,
          "QUANTITY_LIMIT_EXCEEDED",
          "Maximum quantity per dish is 99",
        ],
      } as const;

      const [status, code, message] = errors[result.error];

      return res.status(status).json({
        success: false,
        error: { code, message },
      });
    }

    return res.status(201).json({
      success: true,
      data: {
        item: result.item,
        message: "Dish added to cart successfully",
      },
    });
  } catch (error) {
    console.error("Add cart item error:", error);

    return res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "Could not add dish to cart",
      },
    });
  }
});

// PATCH /api/cart/items/:itemId
router.patch("/items/:itemId", async (req, res) => {
  const validation = updateItemSchema.safeParse(req.body);

  if (!validation.success) {
    return res.status(400).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Quantity must be between 1 and 99",
        details: validation.error.issues,
      },
    });
  }

  const userId = req.user!.id;
  const itemId = String(req.params.itemId ?? "");

  try {
    const result = await runCartTransaction(async (tx) => {
      const item = await tx.cartItem.findFirst({
        where: {
          id: itemId,
          cart: {
            userId,
            status: "ACTIVE",
          },
        },
      });

      if (!item) return null;

      const updated = await tx.cartItem.update({
        where: { id: item.id },
        data: { quantity: validation.data.quantity },
      });

      await tx.cart.update({
        where: { id: item.cartId },
        data: { version: { increment: 1 } },
      });

      return updated;
    });

    if (!result) {
      return res.status(404).json({
        success: false,
        error: {
          code: "CART_ITEM_NOT_FOUND",
          message: "Cart item not found",
        },
      });
    }

    return res.status(200).json({
      success: true,
      data: {
        item: result,
        message: "Cart quantity updated successfully",
      },
    });
  } catch (error) {
    console.error("Cart update error:", error);

    return res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "Could not update cart item",
      },
    });
  }
});

// DELETE /api/cart/items/:itemId
router.delete("/items/:itemId", async (req, res) => {
  const userId = req.user!.id;
  const itemId = String(req.params.itemId ?? "");

  try {
    const deleted = await runCartTransaction(async (tx) => {
      const item = await tx.cartItem.findFirst({
        where: {
          id: itemId,
          cart: {
            userId,
            status: "ACTIVE",
          },
        },
      });

      if (!item) return false;

      await tx.cartItem.delete({
        where: { id: item.id },
      });

      await tx.cart.update({
        where: { id: item.cartId },
        data: { version: { increment: 1 } },
      });

      return true;
    });

    if (!deleted) {
      return res.status(404).json({
        success: false,
        error: {
          code: "CART_ITEM_NOT_FOUND",
          message: "Cart item not found",
        },
      });
    }

    return res.status(200).json({
      success: true,
      data: { message: "Cart item removed successfully" },
    });
  } catch (error) {
    console.error("Cart item deletion error:", error);

    return res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "Could not remove cart item",
      },
    });
  }
});

// DELETE /api/cart/items
router.delete("/items", async (req, res) => {
  const userId = req.user!.id;

  try {
    const cart = await runCartTransaction(async (tx) => {
      const activeCart = await tx.cart.findFirst({
        where: { userId, status: "ACTIVE" },
        orderBy: { createdAt: "desc" },
      });

      if (!activeCart) return null;

      await tx.cartItem.deleteMany({
        where: { cartId: activeCart.id },
      });

      return tx.cart.update({
        where: { id: activeCart.id },
        data: { version: { increment: 1 } },
      });
    });

    return res.status(200).json({
      success: true,
      data: {
        cart,
        message: cart
          ? "Cart cleared successfully"
          : "No active cart to clear",
      },
    });
  } catch (error) {
    console.error("Cart clearing error:", error);

    return res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "Could not clear cart",
      },
    });
  }
});

export default router;
