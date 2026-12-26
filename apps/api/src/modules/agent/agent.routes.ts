
import { Router } from "express";
import { z } from "zod";

import { env } from "../../config/env.js";
import { prisma } from "../../config/prisma.js";
import { authenticate } from "../../middlewares/auth.middleware.js";
import {
  GeminiServiceError,
  runGeminiMcpTurn,
} from "./gemini-mcp.bridge.js";
import {
  OllamaServiceError,
  runOllamaMcpTurn,
} from "./ollama-mcp.bridge.js";

const router = Router();

const chatSchema = z.object({
  message: z.string().trim().min(1).max(4000),
  previousInteractionId: z.string().min(1).optional(),
});

router.post("/chat", authenticate, async (req, res) => {
  const parsed = chatSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      error: {
        code: "INVALID_REQUEST",
        message: "A valid message is required.",
        details: parsed.error.flatten(),
      },
    });
    return;
  }

  const authorization = req.headers.authorization;
  const accessToken = authorization?.slice(7).trim();

  if (!accessToken) {
    res.status(401).json({
      success: false,
      error: {
        code: "UNAUTHORIZED",
        message: "Authentication token is required.",
      },
    });
    return;
  }

  try {
    const userContext = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: {
        profile: {
          select: {
            city: true,
            diet: true,
            defaultBudget: true,
          },
        },
        allergens: {
          select: {
            allergen: true,
          },
        },
        addresses: {
          where: { isDefault: true },
          take: 1,
          select: {
            label: true,
            addressLine: true,
            city: true,
          },
        },
      },
    });

    if (!userContext) {
      res.status(404).json({
        success: false,
        error: {
          code: "USER_NOT_FOUND",
          message: "User profile could not be retrieved.",
        },
      });
      return;
    }

    const profileContext = {
      city: userContext.addresses[0]?.city ?? userContext.profile?.city ?? null,
      profileCity: userContext.profile?.city ?? null,
      diet: userContext.profile?.diet ?? null,
      defaultBudget: userContext.profile?.defaultBudget.toString() ?? null,
      allergens: userContext.allergens.map((item) => item.allergen),
      defaultAddress: userContext.addresses[0]
        ? {
            label: userContext.addresses[0].label,
            addressLine: userContext.addresses[0].addressLine,
            city: userContext.addresses[0].city,
          }
        : null,
    };

    const result =
      env.LLM_PROVIDER === "ollama"
        ? await runOllamaMcpTurn(
            accessToken,
            parsed.data.message,
            parsed.data.previousInteractionId,
            profileContext,
          )
        : await runGeminiMcpTurn(
            accessToken,
            parsed.data.message,
            parsed.data.previousInteractionId,
            profileContext,
          );

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    if (error instanceof OllamaServiceError) {
      console.error("Ollama service error:", error.message);

      res.status(error.statusCode).json({
        success: false,
        error: {
          code: "OLLAMA_SERVICE_ERROR",
          message: error.message,
        },
      });
      return;
    }

    if (error instanceof GeminiServiceError) {
      console.error("Gemini service error:", error.message);

      if (error.statusCode === 429) {
        res.status(429).json({
          success: false,
          error: {
            code: "GEMINI_QUOTA_EXCEEDED",
            message:
              "Gemini API quota exceeded. Please retry after the quota resets.",
          },
        });
        return;
      }

      if (error.statusCode === 503) {
        res.status(503).json({
          success: false,
          error: {
            code: "GEMINI_SERVICE_UNAVAILABLE",
            message:
              "The AI assistant is temporarily unavailable. Please try again later.",
          },
        });
        return;
      }
    }

    console.error("========== AGENT CHAT ERROR ==========");
    console.error("Error:", error);
    console.error(
      "Message:",
      error instanceof Error ? error.message : "Unknown error",
    );
    console.error(
      "Stack:",
      error instanceof Error ? error.stack : "No stack trace",
    );
    console.error("======================================");

    res.status(500).json({
      success: false,
      error: {
        code: "AGENT_CHAT_FAILED",
        message: "The assistant could not process your request.",
      },
    });
  }
});

export default router;
