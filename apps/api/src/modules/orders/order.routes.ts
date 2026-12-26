import { Router, type Request, type Response } from "express";
import { createHash, randomBytes } from "node:crypto";
import { Prisma } from "../../../generated/prisma/client.js";
import { z } from "zod";

import { prisma } from "../../config/prisma.js";
import { authenticate } from "../../middlewares/auth.middleware.js";
import {
  decryptConfirmationToken,
  encryptConfirmationToken,
} from "./order-confirmation.crypto.js";

const router = Router();

router.use(authenticate);

const previewSchema = z.object({
  addressId: z.string().uuid().optional(),
});

const confirmSchema = z.object({
  confirmationId: z.string().uuid(),
  confirmationToken: z.string().min(32).max(200).optional(),
});

const CONFIRMATION_EXPIRY_MINUTES = 10;

function hashValue(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function calculateSubtotal(
  items: Array<{ unitPrice: Prisma.Decimal; quantity: number }>,
): Prisma.Decimal {
  return items.reduce(
    (total, item) =>
      total.plus(item.unitPrice.mul(item.quantity)),
    new Prisma.Decimal(0),
  );
}

function createCartHash(
  cart: {
    id: string;
    version: number;
    items: Array<{
      dishId: string;
      quantity: number;
      unitPrice: Prisma.Decimal;
      dish: {
        name: string;
        isAvailable: boolean;
        restaurantId: string;
      };
    }>;
  },
  address: {
    id: string;
    addressLine: string;
    city: string;
    latitude: number | null;
    longitude: number | null;
  },
): string {
  const payload = {
    cartId: cart.id,
    version: cart.version,
    items: [...cart.items]
      .sort((a, b) => a.dishId.localeCompare(b.dishId))
      .map((item) => ({
        dishId: item.dishId,
        name: item.dish.name,
        quantity: item.quantity,
        unitPrice: item.unitPrice.toString(),
        restaurantId: item.dish.restaurantId,
        isAvailable: item.dish.isAvailable,
      })),
    address: {
      id: address.id,
      addressLine: address.addressLine,
      city: address.city,
      latitude: address.latitude,
      longitude: address.longitude,
    },
  };

  return hashValue(JSON.stringify(payload));
}

// POST /api/orders/preview
router.post("/preview", async (req, res) => {
  const validation = previewSchema.safeParse(req.body);

  if (!validation.success) {
    return res.status(400).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid checkout details",
        details: validation.error.issues,
      },
    });
  }

  const userId = req.user!.id;
  const { addressId } = validation.data;

  try {
    const cart = await prisma.cart.findFirst({
      where: {
        userId,
        status: "ACTIVE",
      },
      orderBy: { createdAt: "desc" },
      include: {
        items: {
          include: {
            dish: {
              include: {
                restaurant: true,
              },
            },
          },
        },
      },
    });

    if (!cart || cart.items.length === 0) {
      return res.status(400).json({
        success: false,
        error: {
          code: "EMPTY_CART",
          message: "Your cart is empty",
        },
      });
    }

    const address = await prisma.userAddress.findFirst({
      where: {
        userId,
        ...(addressId
          ? { id: addressId }
          : { isDefault: true }),
      },
    });

    if (!address) {
      return res.status(400).json({
        success: false,
        error: {
          code: "DELIVERY_ADDRESS_NOT_FOUND",
          message: "Please add or select a delivery address",
        },
      });
    }

    const firstItem = cart.items[0];

    if (!firstItem) {
      return res.status(400).json({
        success: false,
        error: {
          code: "EMPTY_CART",
          message: "Your cart is empty",
        },
      });
    }

    const restaurantId = firstItem.dish.restaurantId;

    const restaurant = firstItem.dish.restaurant;

    if (!restaurant.isOpen) {
      return res.status(409).json({
        success: false,
        error: {
          code: "RESTAURANT_CLOSED",
          message: "Restaurant is currently closed",
        },
      });
    }

    for (const item of cart.items) {
      if (
        item.dish.restaurantId !== restaurantId ||
        !item.dish.isAvailable
      ) {
        return res.status(409).json({
          success: false,
          error: {
            code: "DISH_UNAVAILABLE",
            message: `${item.dish.name} is unavailable`,
          },
        });
      }
    }

    const subtotal = calculateSubtotal(cart.items);

    const cartHash = createCartHash(cart, address);

    const rawToken = randomBytes(32).toString("base64url");
    const tokenHash = hashValue(rawToken);
    const encryptedToken = encryptConfirmationToken(rawToken);

    const expiresAt = new Date(
      Date.now() + CONFIRMATION_EXPIRY_MINUTES * 60 * 1000,
    );

    const confirmation = await prisma.$transaction(
      async (tx) => {
        await tx.orderConfirmation.updateMany({
          where: {
            cartId: cart.id,
            consumedAt: null,
            invalidatedAt: null,
          },
          data: {
            invalidatedAt: new Date(),
          },
        });

        return tx.orderConfirmation.create({
          data: {
            userId,
            cartId: cart.id,
            addressId: address.id,
            tokenHash,
            encryptedToken,
            cartHash,
            cartVersion: cart.version,
            previewTotal: subtotal,
            expiresAt,
          },
        });
      },
      {
        maxWait: 10000,
        timeout: 20000,
      },
    );

    return res.status(200).json({
      success: true,
      data: {
        preview: {
          confirmationId: confirmation.id,
          restaurant: {
            id: restaurant.id,
            name: restaurant.name,
          },
          items: cart.items.map((item) => ({
            dishId: item.dishId,
            name: item.dish.name,
            quantity: item.quantity,
            unitPrice: item.unitPrice.toFixed(2),
            lineTotal: item.unitPrice
              .mul(item.quantity)
              .toFixed(2),
          })),
          subtotal: subtotal.toFixed(2),
          total: subtotal.toFixed(2),
          currency: cart.currency,
          deliveryAddress: {
            addressLine: address.addressLine,
            city: address.city,
          },
          expiresAt,
        },
        confirmationToken: rawToken,
        message: "Review your order and explicitly confirm before placement",
      },
    });
  } catch (error) {
    console.error("Order preview error:", error);

    return res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "Could not generate order preview",
      },
    });
  }
});

// POST /api/orders/confirm
const confirmOrderHandler = async (req: Request, res: Response) => {
  const validation = confirmSchema.safeParse(req.body);

  if (!validation.success) {
    return res.status(400).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid order confirmation details",
        details: validation.error.issues,
      },
    });
  }

  const { confirmationId, confirmationToken } = validation.data;
  const userId = req.user!.id;

  let resolvedToken = confirmationToken;

  if (!resolvedToken) {
    const pendingConfirmation = await prisma.orderConfirmation.findFirst({
      where: {
        id: confirmationId,
        userId,
        consumedAt: null,
        invalidatedAt: null,
        expiresAt: { gt: new Date() },
      },
      select: {
        encryptedToken: true,
      },
    });

    if (!pendingConfirmation) {
      return res.status(409).json({
        success: false,
        error: {
          code: "INVALID_CONFIRMATION",
          message: "Confirmation is invalid, expired, or already used",
        },
      });
    }

    try {
      resolvedToken = decryptConfirmationToken(
        pendingConfirmation.encryptedToken,
      );
    } catch {
      console.error("Could not decrypt order confirmation token");

      return res.status(500).json({
        success: false,
        error: {
          code: "CONFIRMATION_TOKEN_ERROR",
          message: "Could not process order approval",
        },
      });
    }
  }

  const tokenHash = hashValue(resolvedToken);

  try {
    const result = await prisma.$transaction(
      async (tx) => {
        const confirmation = await tx.orderConfirmation.findFirst({
          where: {
            id: confirmationId,
            userId,
            tokenHash,
            consumedAt: null,
            invalidatedAt: null,
            expiresAt: { gt: new Date() },
          },
        });

        if (!confirmation) {
          return { error: "INVALID_CONFIRMATION" as const };
        }

        if (!confirmation.addressId) {
          return { error: "ADDRESS_NOT_FOUND" as const };
        }

        const cart = await tx.cart.findFirst({
          where: {
            id: confirmation.cartId,
            userId,
            status: "ACTIVE",
          },
          include: {
            items: {
              include: {
                dish: {
                  include: {
                    restaurant: true,
                  },
                },
              },
            },
          },
        });

        if (!cart || cart.items.length === 0) {
          return { error: "CART_UNAVAILABLE" as const };
        }

        if (cart.version !== confirmation.cartVersion) {
          return { error: "CART_CHANGED" as const };
        }

        const address = await tx.userAddress.findFirst({
          where: {
            id: confirmation.addressId,
            userId,
          },
        });

        if (!address) {
          return { error: "ADDRESS_NOT_FOUND" as const };
        }

        const cartHash = createCartHash(cart, address);

        if (cartHash !== confirmation.cartHash) {
          return { error: "CART_CHANGED" as const };
        }

        const firstItem = cart.items[0];

        if (!firstItem) {
          return { error: "CART_UNAVAILABLE" as const };
        }

        const restaurantId = firstItem.dish.restaurantId;
        const restaurant = firstItem.dish.restaurant;

        if (!restaurant.isOpen) {
          return { error: "RESTAURANT_CLOSED" as const };
        }

        for (const item of cart.items) {
          if (
            item.dish.restaurantId !== restaurantId ||
            !item.dish.isAvailable
          ) {
            return {
              error: "DISH_UNAVAILABLE" as const,
            };
          }
        }

        const subtotal = calculateSubtotal(cart.items);

        if (!subtotal.equals(confirmation.previewTotal)) {
          return { error: "CART_CHANGED" as const };
        }

        const consumed = await tx.orderConfirmation.updateMany({
          where: {
            id: confirmation.id,
            userId,
            tokenHash,
            consumedAt: null,
            invalidatedAt: null,
            expiresAt: { gt: new Date() },
          },
          data: {
            consumedAt: new Date(),
          },
        });

        if (consumed.count !== 1) {
          return { error: "INVALID_CONFIRMATION" as const };
        }

        const checkedOut = await tx.cart.updateMany({
          where: {
            id: cart.id,
            userId,
            status: "ACTIVE",
            version: confirmation.cartVersion,
          },
          data: {
            status: "CHECKED_OUT",
            version: { increment: 1 },
          },
        });

        if (checkedOut.count !== 1) {
          throw new Error("CHECKOUT_CART_CHANGED");
        }

        const addressSnapshot = JSON.stringify({
          label: address.label,
          addressLine: address.addressLine,
          city: address.city,
          latitude: address.latitude,
          longitude: address.longitude,
        });

        const order = await tx.order.create({
          data: {
            userId,
            restaurantId,
            status: "PLACED",
            subtotal,
            total: subtotal,
            currency: cart.currency,
            deliveryAddressSnapshot: addressSnapshot,
            deliveryLatitude: address.latitude,
            deliveryLongitude: address.longitude,
            items: {
              create: cart.items.map((item) => ({
                dishId: item.dishId,
                dishNameSnapshot: item.dish.name,
                unitPrice: item.unitPrice,
                quantity: item.quantity,
                lineTotal: item.unitPrice.mul(item.quantity),
              })),
            },
            events: {
              create: {
                status: "PLACED",
                note: "Order placed after explicit customer confirmation",
              },
            },
          },
          include: {
            items: true,
            events: true,
            restaurant: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        });

        return { order };
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        maxWait: 10000,
        timeout: 20000,
      },
    );

    if ("error" in result && result.error) {
      const errors = {
        INVALID_CONFIRMATION: [
          409,
          "INVALID_CONFIRMATION",
          "Confirmation token is invalid, expired, or already used",
        ],
        ADDRESS_NOT_FOUND: [
          404,
          "ADDRESS_NOT_FOUND",
          "Delivery address no longer exists",
        ],
        CART_UNAVAILABLE: [
          409,
          "CART_UNAVAILABLE",
          "Cart is unavailable or empty",
        ],
        CART_CHANGED: [
          409,
          "CART_CHANGED",
          "Cart changed after preview. Please generate a new preview",
        ],
        RESTAURANT_CLOSED: [
          409,
          "RESTAURANT_CLOSED",
          "Restaurant is currently closed",
        ],
        DISH_UNAVAILABLE: [
          409,
          "DISH_UNAVAILABLE",
          "One or more dishes are unavailable",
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
        order: result.order,
        message: "Order placed successfully",
      },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2034"
    ) {
      return res.status(409).json({
        success: false,
        error: {
          code: "CHECKOUT_CONFLICT",
          message:
            "Another checkout operation conflicted with this request. Please generate a new order preview.",
        },
      });
    }

    if (
      error instanceof Error &&
      error.message === "CHECKOUT_CART_CHANGED"
    ) {
      return res.status(409).json({
        success: false,
        error: {
          code: "CART_CHANGED",
          message: "Cart changed during checkout. Please generate a new preview.",
        },
      });
    }

    console.error("Order confirmation error:", error);

    return res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "Could not confirm order",
      },
    });
  }
};

router.post("/confirm", confirmOrderHandler);
router.post("/approve", confirmOrderHandler);

const orderHistoryQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

// GET /api/orders
router.get("/", async (req, res) => {
  const validation = orderHistoryQuerySchema.safeParse(req.query);

  if (!validation.success) {
    return res.status(400).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid pagination parameters",
      },
    });
  }

  const userId = req.user!.id;
  const { page, limit } = validation.data;
  const skip = (page - 1) * limit;

  try {
    const [orders, total] = await prisma.$transaction([
      prisma.order.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
        include: {
          restaurant: {
            select: {
              id: true,
              name: true,
              city: true,
            },
          },
          items: true,
        },
      }),
      prisma.order.count({
        where: { userId },
      }),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        orders,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
          hasNextPage: skip + orders.length < total,
          hasPreviousPage: page > 1,
        },
      },
    });
  } catch (error) {
    console.error("Order history error:", error);

    return res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "Could not retrieve order history",
      },
    });
  }
});

// GET /api/orders/:id
router.get("/:id", async (req, res) => {
  const orderId = String(req.params.id ?? "");

  if (!z.string().uuid().safeParse(orderId).success) {
    return res.status(400).json({
      success: false,
      error: {
        code: "INVALID_ORDER_ID",
        message: "Invalid order ID",
      },
    });
  }

  try {
    const order = await prisma.order.findFirst({
      where: {
        id: orderId,
        userId: req.user!.id,
      },
      include: {
        restaurant: {
          select: {
            id: true,
            name: true,
            city: true,
            cuisine: true,
          },
        },
        items: true,
        events: {
          orderBy: {
            createdAt: "asc",
          },
        },
      },
    });

    if (!order) {
      return res.status(404).json({
        success: false,
        error: {
          code: "ORDER_NOT_FOUND",
          message: "Order not found",
        },
      });
    }

    return res.status(200).json({
      success: true,
      data: { order },
    });
  } catch (error) {
    console.error("Order details error:", error);

    return res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "Could not retrieve order details",
      },
    });
  }
});

const cancelOrderSchema = z.object({
  reason: z.string().trim().min(3).max(500).optional(),
});

// POST /api/orders/:id/cancel
router.post("/:id/cancel", async (req, res) => {
  const orderId = String(req.params.id ?? "");

  if (!z.string().uuid().safeParse(orderId).success) {
    return res.status(400).json({
      success: false,
      error: {
        code: "INVALID_ORDER_ID",
        message: "Invalid order ID",
      },
    });
  }

  const validation = cancelOrderSchema.safeParse(req.body ?? {});

  if (!validation.success) {
    return res.status(400).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid cancellation details",
        details: validation.error.issues,
      },
    });
  }

  const userId = req.user!.id;
  const reason = validation.data.reason ?? "Cancelled by customer";

  try {
    const result = await prisma.$transaction(
      async (tx) => {
        const existingOrder = await tx.order.findFirst({
          where: {
            id: orderId,
            userId,
          },
          select: {
            id: true,
            status: true,
          },
        });

        if (!existingOrder) {
          return { error: "ORDER_NOT_FOUND" as const };
        }

        if (existingOrder.status !== "PLACED") {
          return { error: "ORDER_NOT_CANCELLABLE" as const };
        }

        const updated = await tx.order.updateMany({
          where: {
            id: orderId,
            userId,
            status: "PLACED",
          },
          data: {
            status: "CANCELLED",
          },
        });

        if (updated.count !== 1) {
          return { error: "ORDER_NOT_CANCELLABLE" as const };
        }

        await tx.orderEvent.create({
          data: {
            orderId,
            status: "CANCELLED",
            note: reason,
          },
        });

        const order = await tx.order.findUnique({
          where: { id: orderId },
          include: {
            restaurant: {
              select: {
                id: true,
                name: true,
              },
            },
            items: true,
            events: {
              orderBy: {
                createdAt: "asc",
              },
            },
          },
        });

        return { order };
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        maxWait: 10000,
        timeout: 20000,
      },
    );

    if ("error" in result && result.error) {
      if (result.error === "ORDER_NOT_FOUND") {
        return res.status(404).json({
          success: false,
          error: {
            code: "ORDER_NOT_FOUND",
            message: "Order not found",
          },
        });
      }

      return res.status(409).json({
        success: false,
        error: {
          code: "ORDER_NOT_CANCELLABLE",
          message: "Only orders with PLACED status can be cancelled",
        },
      });
    }

    return res.status(200).json({
      success: true,
      data: {
        order: result.order,
        message: "Order cancelled successfully",
      },
    });
  } catch (error) {
    console.error("Order cancellation error:", error);

    return res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "Could not cancel order",
      },
    });
  }
});

export default router;
