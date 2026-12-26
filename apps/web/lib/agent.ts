
import { apiRequest } from "./api";

export type ChatInput = {
  message: string;
  previousInteractionId?: string;
};

export type AgentDish = {
  id: string;
  name: string;
  price: string | number;
  vegType: "veg" | "egg" | "nonveg";
  jainFriendly: boolean;
  spiceLevel: number;
  rating: string | number;
  prepMinutes: number;
  isAvailable: boolean;
  restaurant: {
    id: string;
    name: string;
    city: string;
    cuisine: string;
    isOpen: boolean;
  };
  allergens: Array<{
    allergen: string;
  }>;
};

export type AgentRestaurant = {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  rating: string | number;
  priceBand: number;
  isOpen: boolean;
};

export type ChatResponse = {
  text: string;
  interactionId: string;
  pendingConfirmationId?: string | null;
  recommendations: {
    dishes: AgentDish[];
    restaurants: AgentRestaurant[];
    appliedFilters: unknown;
  };
};

export function sendChatMessage(
  input: ChatInput,
  token: string,
): Promise<ChatResponse> {
  return apiRequest<ChatResponse>("/api/agent/chat", {
    method: "POST",
    token,
    body: JSON.stringify(input),
  });
}

export function approveOrder(
  confirmationId: string,
  token: string,
): Promise<unknown> {
  return apiRequest<unknown>("/api/orders/approve", {
    method: "POST",
    token,
    body: JSON.stringify({ confirmationId }),
  });
}
