import { apiRequest } from "./api";

export type Diet = "veg" | "jain" | "eggetarian" | "nonveg";

export type UserProfile = {
  city: string;
  diet: Diet;
  defaultBudget: number | string;
};

export type UserAddress = {
  id: string;
  userId: string;
  label: string | null;
  addressLine: string;
  city: string;
  latitude: number | null;
  longitude: number | null;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
};

export type ProfileResponse = {
  user: {
    id: string;
    name: string;
    email: string;
    profile: UserProfile | null;
  };
  allergens: string[];
  default_address: UserAddress | null;
};

export type UpdateProfileInput = {
  city: string;
  diet: Diet;
  defaultBudget: number;
  allergens: string[];
};

export type UpdateProfileResponse = {
  profile: UserProfile;
  allergens: string[];
};

export function getProfile(token: string) {
  return apiRequest<ProfileResponse>("/api/profile", {
    method: "GET",
    token,
  });
}

export function updateProfile(
  input: UpdateProfileInput,
  token: string,
) {
  return apiRequest<UpdateProfileResponse>("/api/profile", {
    method: "PATCH",
    token,
    body: JSON.stringify(input),
  });
}
