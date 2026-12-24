import express from "express";
import { env } from "./config/env.js";
import { prisma } from "./config/prisma.js";
import authRoutes from "./modules/auth/auth.routes.js";
import profileRoutes from "./modules/profile/profile.routes.js";
import evalRoutes from "./modules/auth/eval.routes.js";
import addressRoutes from "./modules/profile/address.routes.js";
import restaurantRoutes from "./modules/catalog/restaurant.routes.js";
import dishRoutes from "./modules/catalog/dish.routes.js";
import cartRoutes from "./modules/cart/cart.routes.js";
import orderRoutes from "./modules/orders/order.routes.js";
import { startOrderLifecycleSimulator } from "./modules/orders/order-lifecycle.service.js";
import agentRoutes from "./modules/agent/agent.routes.js";

const app = express();

const allowedOrigins = new Set([
  "http://localhost:3000",
]);

app.disable("x-powered-by");

// CORS middleware must run before API routes.
app.use((req, res, next) => {
  const origin = req.headers.origin;

  if (origin && allowedOrigins.has(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
  }

  res.setHeader("Vary", "Origin");
  res.setHeader(
    "Access-Control-Allow-Methods",
    "GET, POST, PUT, PATCH, DELETE, OPTIONS",
  );
  res.setHeader(
    "Access-Control-Allow-Headers",
    "Content-Type, Authorization",
  );

  if (req.method === "OPTIONS") {
    return res.sendStatus(204);
  }

  next();
});

app.use(express.json());

app.use("/api/auth", authRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api/eval", evalRoutes);
app.use("/api/addresses", addressRoutes);
app.use("/api/restaurants", restaurantRoutes);
app.use("/api/dishes", dishRoutes);
app.use("/api/cart", cartRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/agent", agentRoutes);

app.get("/health", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;

    res.status(200).json({
      success: true,
      data: {
        status: "healthy",
        database: "connected",
      },
    });
  } catch {
    res.status(503).json({
      success: false,
      error: {
        code: "DATABASE_UNAVAILABLE",
        message: "Database connection failed",
      },
    });
  }
});

startOrderLifecycleSimulator();

app.listen(env.PORT, () => {
  console.log(`Twiggy Genie API running on port ${env.PORT}`);
});
