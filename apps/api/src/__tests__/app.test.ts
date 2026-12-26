
import { afterEach, describe, expect, it } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";
import { createHash, randomBytes } from "node:crypto";
import { Prisma } from "../../generated/prisma/client.js";
import { app } from "../app.js";
import { env } from "../config/env.js";
import { encryptConfirmationToken } from "../modules/orders/order-confirmation.crypto.js";
import { prisma } from "../config/prisma.js";

const createdUserIds: string[] = [];
const createdRestaurantIds: string[] = [];
const createdDishIds: string[] = [];

function createJwt(userId: string) {
  return jwt.sign(
    { sub: userId },
    env.JWT_SECRET,
    {
      algorithm: "HS256",
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
      expiresIn: "5m",
    },
  );
}

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

async function createUserWithCart() {
  const user = await prisma.user.create({
    data: {
      email: `confirmation-test-${randomBytes(8).toString("hex")}@example.com`,
      name: "Confirmation Security Test",
    },
  });

  createdUserIds.push(user.id);

  const cart = await prisma.cart.create({
    data: {
      userId: user.id,
    },
  });

  return { userId: user.id, cartId: cart.id };
}

async function createConfirmation(
  userId: string,
  cartId: string,
  options: {
    expiresAt?: Date;
    consumedAt?: Date | null;
    invalidatedAt?: Date | null;
  } = {},
) {
  const rawToken = randomBytes(32).toString("base64url");

  const confirmation = await prisma.orderConfirmation.create({
    data: {
      userId,
      cartId,
      tokenHash: hashToken(rawToken),
      encryptedToken: encryptConfirmationToken(rawToken),
      cartHash: "security-test-cart-hash",
      cartVersion: 1,
      previewTotal: "100.00",
      expiresAt:
        options.expiresAt ??
        new Date(Date.now() + 5 * 60 * 1000),
      consumedAt: options.consumedAt ?? null,
      invalidatedAt: options.invalidatedAt ?? null,
    },
  });

  return {
    confirmationId: confirmation.id,
    confirmationToken: rawToken,
  };
}

async function createValidCheckoutFixture() {
  const { userId, cartId } = await createUserWithCart();

  const suffix = randomBytes(6).toString("hex");
  const restaurantId = `test-restaurant-${suffix}`;
  const dishId = `test-dish-${suffix}`;

  createdRestaurantIds.push(restaurantId);
  createdDishIds.push(dishId);

  const restaurant = await prisma.restaurant.create({
    data: {
      id: restaurantId,
      name: "Concurrency Test Restaurant",
      city: "Bengaluru",
      cuisine: "Test",
      isOpen: true,
    },
  });

  const dish = await prisma.dish.create({
    data: {
      id: dishId,
      restaurantId: restaurant.id,
      name: "Concurrency Test Dish",
      vegType: "veg",
      jainFriendly: true,
      category: "other",
      price: "100.00",
      prepMinutes: 15,
      isAvailable: true,
    },
  });

  const address = await prisma.userAddress.create({
    data: {
      userId,
      addressLine: "Concurrency Test Address",
      city: "Bengaluru",
      isDefault: true,
    },
  });

  const cart = await prisma.cart.findUniqueOrThrow({
    where: { id: cartId },
  });

  const cartItem = await prisma.cartItem.create({
    data: {
      cartId,
      dishId: dish.id,
      quantity: 1,
      unitPrice: "100.00",
    },
  });

  const cartHash = hashToken(
    JSON.stringify({
      cartId,
      version: cart.version,
      items: [{
        dishId: dish.id,
        name: dish.name,
        quantity: 1,
        unitPrice: new Prisma.Decimal("100.00").toString(),
        restaurantId: restaurant.id,
        isAvailable: true,
      }],
      address: {
        id: address.id,
        addressLine: address.addressLine,
        city: address.city,
        latitude: null,
        longitude: null,
      },
    }),
  );

  const rawToken = randomBytes(32).toString("base64url");

  const confirmation = await prisma.orderConfirmation.create({
    data: {
      userId,
      cartId,
      addressId: address.id,
      tokenHash: hashToken(rawToken),
      encryptedToken: encryptConfirmationToken(rawToken),
      cartHash,
      cartVersion: cart.version,
      previewTotal: "100.00",
      expiresAt: new Date(Date.now() + 5 * 60 * 1000),
    },
  });

  return {
    userId,
    cartId,
    cartItemId: cartItem.id,
    restaurantId,
    confirmationId: confirmation.id,
    confirmationToken: rawToken,
  };
}

afterEach(async () => {
  if (createdUserIds.length === 0) return;

  await prisma.order.deleteMany({
    where: { userId: { in: createdUserIds } },
  });

  await prisma.orderConfirmation.deleteMany({
    where: { userId: { in: createdUserIds } },
  });

  await prisma.cart.deleteMany({
    where: { userId: { in: createdUserIds } },
  });

  await prisma.userAddress.deleteMany({
    where: { userId: { in: createdUserIds } },
  });

  await prisma.user.deleteMany({
    where: { id: { in: createdUserIds } },
  });

  if (createdDishIds.length > 0) {
    await prisma.dish.deleteMany({
      where: { id: { in: createdDishIds } },
    });
  }

  if (createdRestaurantIds.length > 0) {
    await prisma.restaurant.deleteMany({
      where: { id: { in: createdRestaurantIds } },
    });
  }

  createdUserIds.length = 0;
  createdDishIds.length = 0;
  createdRestaurantIds.length = 0;
});

describe("Order API authentication", () => {
  it("rejects order confirmation without a bearer token", async () => {
    const response = await request(app)
      .post("/api/orders/confirm")
      .send({
        confirmationId: "79c14fbd-779c-4220-851d-680811b78f00",
        confirmationToken: "a".repeat(43),
      });

    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe("UNAUTHORIZED");
  });

  it("rejects an invalid bearer token", async () => {
    const response = await request(app)
      .post("/api/orders/confirm")
      .set("Authorization", "Bearer invalid.jwt.token")
      .send({
        confirmationId: "79c14fbd-779c-4220-851d-680811b78f00",
        confirmationToken: "a".repeat(43),
      });

    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe("INVALID_TOKEN");
  });

  it("accepts a valid JWT and rejects an invalid confirmation ID", async () => {
    const token = createJwt("79c14fbd-779c-4220-851d-680811b78f00");

    const response = await request(app)
      .post("/api/orders/confirm")
      .set("Authorization", `Bearer ${token}`)
      .send({
        confirmationId: "invalid-id",
        confirmationToken: "a".repeat(43),
      });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("rejects a short confirmation token after authentication", async () => {
    const token = createJwt("79c14fbd-779c-4220-851d-680811b78f00");

    const response = await request(app)
      .post("/api/orders/confirm")
      .set("Authorization", `Bearer ${token}`)
      .send({
        confirmationId: "79c14fbd-779c-4220-851d-680811b78f00",
        confirmationToken: "short",
      });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("rejects a confirmation ID that does not exist", async () => {
    const token = createJwt("79c14fbd-779c-4220-851d-680811b78f00");

    const response = await request(app)
      .post("/api/orders/confirm")
      .set("Authorization", `Bearer ${token}`)
      .send({
        confirmationId: "00000000-0000-4000-8000-000000000001",
        confirmationToken: "a".repeat(43),
      });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("INVALID_CONFIRMATION");
  });
});

describe("Order confirmation security", () => {
  it("rejects an expired confirmation", async () => {
    const { userId, cartId } = await createUserWithCart();

    const confirmation = await createConfirmation(userId, cartId, {
      expiresAt: new Date(Date.now() - 60 * 1000),
    });

    const response = await request(app)
      .post("/api/orders/confirm")
      .set("Authorization", `Bearer ${createJwt(userId)}`)
      .send(confirmation);

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("INVALID_CONFIRMATION");
  });

  it("rejects an already-consumed confirmation", async () => {
    const { userId, cartId } = await createUserWithCart();

    const confirmation = await createConfirmation(userId, cartId, {
      consumedAt: new Date(),
    });

    const response = await request(app)
      .post("/api/orders/confirm")
      .set("Authorization", `Bearer ${createJwt(userId)}`)
      .send(confirmation);

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("INVALID_CONFIRMATION");
  });

  it("rejects a confirmation belonging to another user", async () => {
    const owner = await createUserWithCart();
    const attacker = await createUserWithCart();

    const confirmation = await createConfirmation(
      owner.userId,
      owner.cartId,
    );

    const response = await request(app)
      .post("/api/orders/confirm")
      .set("Authorization", `Bearer ${createJwt(attacker.userId)}`)
      .send(confirmation);

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("INVALID_CONFIRMATION");
  });

  it("rejects an invalidated confirmation", async () => {
    const { userId, cartId } = await createUserWithCart();

    const confirmation = await createConfirmation(userId, cartId, {
      invalidatedAt: new Date(),
    });

    const response = await request(app)
      .post("/api/orders/confirm")
      .set("Authorization", `Bearer ${createJwt(userId)}`)
      .send(confirmation);

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("INVALID_CONFIRMATION");
  });

  it("rejects an incorrect confirmation token", async () => {
    const { userId, cartId } = await createUserWithCart();

    const confirmation = await createConfirmation(userId, cartId);

    const response = await request(app)
      .post("/api/orders/confirm")
      .set("Authorization", `Bearer ${createJwt(userId)}`)
      .send({
        confirmationId: confirmation.confirmationId,
        confirmationToken: randomBytes(32).toString("base64url"),
      });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("INVALID_CONFIRMATION");
  });

  it("allows only one order when the same confirmation is submitted concurrently", async () => {
    const fixture = await createValidCheckoutFixture();
    const jwtToken = createJwt(fixture.userId);

    const payload = {
      confirmationId: fixture.confirmationId,
      confirmationToken: fixture.confirmationToken,
    };

    const [firstResponse, secondResponse] = await Promise.all([
      request(app)
        .post("/api/orders/confirm")
        .set("Authorization", `Bearer ${jwtToken}`)
        .send(payload),

      request(app)
        .post("/api/orders/confirm")
        .set("Authorization", `Bearer ${jwtToken}`)
        .send(payload),
    ]);

    const responses = [firstResponse, secondResponse];

    const successfulResponses = responses.filter(
      (response) => response.status === 201,
    );

    expect(successfulResponses).toHaveLength(1);

    const orders = await prisma.order.findMany({
      where: { userId: fixture.userId },
    });

    expect(orders).toHaveLength(1);

    const cart = await prisma.cart.findUniqueOrThrow({
      where: { id: fixture.cartId },
    });

    expect(cart.status).toBe("CHECKED_OUT");
  });

  it("rejects an old confirmation after the cart quantity changes", async () => {
    const fixture = await createValidCheckoutFixture();
    const jwtToken = createJwt(fixture.userId);

    // Change the cart after generating the confirmation.
    const updateResponse = await request(app)
      .patch(`/api/cart/items/${fixture.cartItemId}`)
      .set("Authorization", `Bearer ${jwtToken}`)
      .send({ quantity: 2 });

    expect(updateResponse.status).toBe(200);

    // Attempt checkout using the old confirmation.
    const confirmResponse = await request(app)
      .post("/api/orders/confirm")
      .set("Authorization", `Bearer ${jwtToken}`)
      .send({
        confirmationId: fixture.confirmationId,
        confirmationToken: fixture.confirmationToken,
      });

    expect(confirmResponse.status).toBe(409);
    expect(confirmResponse.body.error.code).toBe("CART_CHANGED");

    const orders = await prisma.order.findMany({
      where: { userId: fixture.userId },
    });

    expect(orders).toHaveLength(0);
  });
});

describe("Explicit order approval", () => {
  it("rejects approval without authentication", async () => {
    const response = await request(app)
      .post("/api/orders/approve")
      .send({
        confirmationId: "79c14fbd-779c-4220-851d-680811b78f00",
      });

    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
  });

  it("approves an order using the encrypted server-side token", async () => {
    const fixture = await createValidCheckoutFixture();

    const response = await request(app)
      .post("/api/orders/approve")
      .set("Authorization", `Bearer ${createJwt(fixture.userId)}`)
      .send({
        confirmationId: fixture.confirmationId,
      });

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.data.order).toBeDefined();

    const orders = await prisma.order.findMany({
      where: { userId: fixture.userId },
    });

    expect(orders).toHaveLength(1);
  });

  it("rejects approval belonging to another user", async () => {
    const owner = await createUserWithCart();
    const attacker = await createUserWithCart();

    const confirmation = await createConfirmation(
      owner.userId,
      owner.cartId,
    );

    const response = await request(app)
      .post("/api/orders/approve")
      .set("Authorization", `Bearer ${createJwt(attacker.userId)}`)
      .send({
        confirmationId: confirmation.confirmationId,
      });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("INVALID_CONFIRMATION");
  });

  it("rejects an expired approval", async () => {
    const { userId, cartId } = await createUserWithCart();

    const confirmation = await createConfirmation(userId, cartId, {
      expiresAt: new Date(Date.now() - 60 * 1000),
    });

    const response = await request(app)
      .post("/api/orders/approve")
      .set("Authorization", `Bearer ${createJwt(userId)}`)
      .send({
        confirmationId: confirmation.confirmationId,
      });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("INVALID_CONFIRMATION");
  });

  it("rejects an already-consumed approval", async () => {
    const { userId, cartId } = await createUserWithCart();

    const confirmation = await createConfirmation(userId, cartId, {
      consumedAt: new Date(),
    });

    const response = await request(app)
      .post("/api/orders/approve")
      .set("Authorization", `Bearer ${createJwt(userId)}`)
      .send({
        confirmationId: confirmation.confirmationId,
      });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("INVALID_CONFIRMATION");
  });
});
