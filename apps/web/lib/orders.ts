import { apiRequest } from "./api";

export type OrderStatus =
  | "PLACED"
  | "PREPARING"
  | "READY"
  | "OUT_FOR_DELIVERY"
  | "DELIVERED"
  | "CANCELLED"
  | string;

export type OrderItem = {
  id: string;
  dishId: string;
  dishNameSnapshot: string;
  unitPrice: string;
  quantity: number;
  lineTotal: string;
};

export type OrderEvent = {
  id: string;
  status: OrderStatus;
  note: string | null;
  createdAt: string;
};

export type OrderRestaurant = {
  id: string;
  name: string;
  city?: string;
  cuisine?: string;
};

export type Order = {
  id: string;
  status: OrderStatus;
  subtotal: string;
  total: string;
  currency: string;
  deliveryAddressSnapshot: string;
  createdAt: string;
  updatedAt: string;
  restaurant: OrderRestaurant;
  items: OrderItem[];
  events?: OrderEvent[];
};

export type Pagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
};

export type OrderHistoryResponse = {
  orders: Order[];
  pagination: Pagination;
};

export type OrderDetailsResponse = {
  order: Order;
};

export type CancelOrderResponse = {
  order: Order;
  message: string;
};

export type CheckoutPreviewItem = {
  dishId: string;
  name: string;
  quantity: number;
  unitPrice: string;
  lineTotal: string;
};

export type CheckoutPreview = {
  confirmationId: string;
  restaurant: {
    id: string;
    name: string;
  };
  items: CheckoutPreviewItem[];
  subtotal: string;
  total: string;
  currency: string;
  deliveryAddress: {
    addressLine: string;
    city: string;
  };
  expiresAt: string;
};

export type CheckoutPreviewResponse = {
  preview: CheckoutPreview;
  confirmationToken: string;
  message: string;
};

export type ConfirmCheckoutResponse = {
  order: Order;
  message: string;
};

export function getOrders(
  token: string,
  page = 1,
  limit = 10,
): Promise<OrderHistoryResponse> {
  return apiRequest<OrderHistoryResponse>(
    `/api/orders?page=${page}&limit=${limit}`,
    { token },
  );
}

export function getOrder(
  orderId: string,
  token: string,
): Promise<OrderDetailsResponse> {
  return apiRequest<OrderDetailsResponse>(
    `/api/orders/${encodeURIComponent(orderId)}`,
    { token },
  );
}

export function cancelOrder(
  orderId: string,
  token: string,
  reason?: string,
): Promise<CancelOrderResponse> {
  return apiRequest<CancelOrderResponse>(
    `/api/orders/${encodeURIComponent(orderId)}/cancel`,
    {
      method: "POST",
      token,
      body: JSON.stringify(
        reason ? { reason } : {},
      ),
    },
  );
}

export function createCheckoutPreview(
  token: string,
  addressId?: string,
): Promise<CheckoutPreviewResponse> {
  return apiRequest<CheckoutPreviewResponse>(
    "/api/orders/preview",
    {
      method: "POST",
      token,
      body: JSON.stringify(
        addressId ? { addressId } : {},
      ),
    },
  );
}

export function confirmCheckout(
  token: string,
  confirmationId: string,
  confirmationToken: string,
): Promise<ConfirmCheckoutResponse> {
  return apiRequest<ConfirmCheckoutResponse>(
    "/api/orders/confirm",
    {
      method: "POST",
      token,
      body: JSON.stringify({
        confirmationId,
        confirmationToken,
      }),
    },
  );
}
