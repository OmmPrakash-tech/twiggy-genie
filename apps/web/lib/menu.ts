import { apiRequest } from "./api";

export type MenuRestaurant = {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  isOpen: boolean;
};

export type MenuDish = {
  id: string;
  name: string;
  description: string | null;
  price: string | number;
  vegType: "veg" | "egg" | "nonveg";
  jainFriendly: boolean;
  spiceLevel: number;
  rating: string | number;
  prepMinutes: number;
  isAvailable: boolean;
  allergens: Array<{
    allergen: string;
  }>;
};

export type MenuResponse = {
  restaurant: MenuRestaurant;
  dishes: MenuDish[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  };
};

export function getRestaurantMenu(
  restaurantId: string,
  page = 1,
  limit = 25,
) {
  return apiRequest<MenuResponse>(
    `/api/restaurants/${encodeURIComponent(restaurantId)}/menu?page=${page}&limit=${limit}`,
  );
}

export function addDishToCart(
  dishId: string,
  quantity: number,
  token: string,
) {
  return apiRequest<{
    item: {
      id: string;
    };
    message: string;
  }>("/api/cart/items", {
    method: "POST",
    token,
    body: JSON.stringify({
      dishId,
      quantity,
    }),
  });
}
