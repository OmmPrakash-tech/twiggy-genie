import { apiRequest } from "./api";

export type ChatInput = {
  message: string;
  previousInteractionId?: string;
};

export type ChatResponse = {
  text: string;
  interactionId: string;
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
