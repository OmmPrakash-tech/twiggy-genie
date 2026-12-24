import { apiRequest } from "./api";

export type CartRestaurant = {
  id: string;
  name: string;
  city: string;
  isOpen: boolean;
};

export type CartDish = {
  id: string;
  name: string;
  description?: string | null;
  price: string;
  vegType: string;
  jainFriendly: boolean;
  spiceLevel: number;
  prepMinutes: number;
  rating: string | number;
  isAvailable: boolean;
  restaurant: CartRestaurant;
  allergens: {
    allergen: string;
  }[];
};

export type CartItem = {
  id: string;
  cartId: string;
  dishId: string;
  quantity: number;
  unitPrice: string;
  createdAt: string;
  updatedAt: string;
  dish: CartDish;
};

export type Cart = {
  id: string;
  userId: string;
  status: string;
  version: number;
  createdAt: string;
  updatedAt: string;
  items: CartItem[];
};

export type CartResponse = {
  cart: Cart | null;
  subtotal: string;
  itemCount: number;
};

export type CartMutationResponse = {
  item?: CartItem;
  message: string;
};

export function getCart(token: string) {
  return apiRequest<CartResponse>("/api/cart", { token });
}

export function addCartItem(
  dishId: string,
  quantity: number,
  token: string,
) {
  return apiRequest<CartMutationResponse>("/api/cart/items", {
    method: "POST",
    token,
    body: JSON.stringify({ dishId, quantity }),
  });
}

export function updateCartItem(
  itemId: string,
  quantity: number,
  token: string,
) {
  return apiRequest<CartMutationResponse>(
    `/api/cart/items/${encodeURIComponent(itemId)}`,
    {
      method: "PATCH",
      token,
      body: JSON.stringify({ quantity }),
    },
  );
}

export function removeCartItem(
  itemId: string,
  token: string,
) {
  return apiRequest<{ message: string }>(
    `/api/cart/items/${encodeURIComponent(itemId)}`,
    {
      method: "DELETE",
      token,
    },
  );
}

export function clearCart(token: string) {
  return apiRequest<{ cart: Cart | null; message: string }>(
    "/api/cart/items",
    {
      method: "DELETE",
      token,
    },
  );
}
