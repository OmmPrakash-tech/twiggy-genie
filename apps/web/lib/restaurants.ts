import { apiRequest } from "./api";

export type Restaurant = {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description: string;
  rating: number;
  priceBand: number;
  isOpen: boolean;
};

export type RestaurantResponse = {
  restaurants: Restaurant[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  };
};

export type RestaurantFilters = {
  city?: string;
  cuisine?: string;
  search?: string;
  isOpen?: boolean;
  minRating?: number;
  priceBand?: number;
  sortBy?: "rating" | "name";
  page?: number;
  limit?: number;
};

export function getRestaurants(filters: RestaurantFilters = {}) {
  const params = new URLSearchParams();

  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== "") {
      params.set(key, String(value));
    }
  });

  return apiRequest<RestaurantResponse>(
    `/api/restaurants?${params.toString()}`,
  );
}
