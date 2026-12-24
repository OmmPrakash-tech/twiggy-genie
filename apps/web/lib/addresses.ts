import { apiRequest } from "./api";
import type { UserAddress } from "./profile";

export type AddressInput = {
  label?: string;
  addressLine: string;
  city: string;
  latitude?: number;
  longitude?: number;
  isDefault?: boolean;
};

export type AddressListResponse = {
  addresses: UserAddress[];
};

export type AddressMutationResponse = {
  address: UserAddress;
};

export type AddressDeleteResponse = {
  message: string;
};

export function getAddresses(token: string) {
  return apiRequest<AddressListResponse>("/api/addresses", {
    method: "GET",
    token,
  });
}

export function createAddress(
  input: AddressInput,
  token: string,
) {
  return apiRequest<AddressMutationResponse>("/api/addresses", {
    method: "POST",
    token,
    body: JSON.stringify(input),
  });
}

export function updateAddress(
  addressId: string,
  input: Partial<AddressInput>,
  token: string,
) {
  return apiRequest<AddressMutationResponse>(
    `/api/addresses/${addressId}`,
    {
      method: "PATCH",
      token,
      body: JSON.stringify(input),
    },
  );
}

export function deleteAddress(
  addressId: string,
  token: string,
) {
  return apiRequest<AddressDeleteResponse>(
    `/api/addresses/${addressId}`,
    {
      method: "DELETE",
      token,
    },
  );
}
