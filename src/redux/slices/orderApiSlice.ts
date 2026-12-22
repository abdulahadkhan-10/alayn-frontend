import { baseApi } from "../store/baseApi";
import type { AppOrderInfo } from "@/lib/appOrder";

/** A Swiggy / Zomato order nobody has accepted or rejected yet */
export interface WaitingAppOrder {
  id: string;
  app: AppOrderInfo["app"];
  externalOrderId: string;
  outletName: string;
  secondsLeft: number;
  totalPaise: number;
  cash: boolean;
  customerName?: string;
  instructions: string;
  items: { name: string; quantity: number; options: string[] }[];
}

export interface OrderItemModifier {
  id?: string;
  name: string;
  price?: number;
  pricePaise?: number;
  isVariant?: boolean;
}

export interface OrderItem {
  id?: string;
  menuItemId: string;
  quantity: number;
  unitPrice: number;
  notes?: string;
  modifiers?: OrderItemModifier[];
  modifiersJson?: string;
  menuItem?: {
    id: string;
    name: string;
    price: number;
  };
}

/** One part of a payment or split payment. Amounts are whole paise. */
export interface SplitPaymentPart {
  method: "CASH" | "CARD" | "UPI" | "SWIGGY" | "ZOMATO" | "EAZYDINER";
  amountPaise: number;
  /** UPI UTR / card approval code / partner order ref */
  reference?: string;
  /** Cashier confirmed an online payment was received (required for UPI / card / partner at settlement) */
  verified?: boolean;
}

export interface CreateOrderPayload {
  outletId?: string;
  orderSource: "TABLE" | "COUNTER" | "QR" | "DELIVERY";
  tableNo?: string;
  customerName?: string;
  customerPhone?: string;
  items: {
    menuItemId: string;
    quantity: number;
    notes?: string;
    // The server prices each option from the menu by id; the rest is ignored
    modifiers?: OrderItemModifier[];
  }[];
  paymentMethod: "CASH" | "CARD" | "UPI";
  discountAmount?: number;
  couponCode?: string;
  couponId?: string;
  taxAmount?: number;
  notes?: string;
  /** One per attempt, so an order whose reply was lost is never saved twice (see the offline sync). */
  clientOrderId?: string;
}

export interface Order {
  id: string;
  orderNo: string;
  orderNumber?: string;
  outletId: string;
  branchName?: string;
  orderSource: "TABLE" | "COUNTER" | "QR" | "DELIVERY";
  tableNo?: string;
  status: "SENT_TO_KITCHEN" | "PREPARING" | "READY" | "SERVED" | "DISPATCHED" | "COMPLETED" | "CANCELLED";
  totalAmount: number;
  subtotal: number;
  taxAmount: number;
  cgstAmount?: number;
  sgstAmount?: number;
  serviceTaxAmount?: number;
  serviceChargeAmount?: number;
  serviceChargeRate?: number | null;
  cgstRate?: number | null;
  sgstRate?: number | null;
  roundOffAmount?: number;
  serviceChargeWaived?: boolean;
  serviceChargeWaiveReason?: string | null;
  isDineIn?: boolean;
  gstRegistrationType?: "REGULAR" | "COMPOSITION" | "UNREGISTERED";
  discountAmount: number;
  couponCode?: string | null;
  couponId?: string | null;
  /** "SPLIT" when the bill was paid with more than one method */
  paymentMethod: "CASH" | "CARD" | "UPI" | "SWIGGY" | "ZOMATO" | "EAZYDINER" | "SPLIT";
  paymentStatus: "PENDING" | "CONFIRMED" | "FAILED";
  isSplitPayment?: boolean;
  /** Confirmed payments on the bill, one per part of a split */
  paymentSplits?: { method: string; amountPaise: number; amount: number; reference: string | null }[];
  payments?: { id: string; method: string; amountPaise: number; status: "PENDING" | "CONFIRMED" | "FAILED" | "VOID"; reference?: string | null }[];
  paidAmount?: number;
  balanceDue?: number;
  balanceDuePaise?: number;
  placedByName?: string;
  placedByRole?: string;
  customerName?: string;
  customerPhone?: string;
  orderItems: OrderItem[];
  /** Set when the order came from Swiggy / Zomato */
  appOrder?: AppOrderInfo | null;
  /** The status was saved, but Swiggy / Zomato could not be told */
  appWarning?: string;
  createdAt: string;
  updatedAt: string;
  outlet?: {
    name?: string;
    address?: string;
    city?: string;
    state?: string;
    phone?: string;
    gstin?: string;
    receiptTagline?: string;
    receiptFooter?: string;
    upiId?: string;
  };
}

export type CompletedDatePreset = "TODAY" | "YESTERDAY" | "LAST_7_DAYS" | "LAST_30_DAYS";

export interface CompletedOrdersParams {
  datePreset?: CompletedDatePreset;
  startDate?: string;
  endDate?: string;
  source?: string;
  paymentMethod?: string;
  placedByName?: string;
  search?: string;
}

export interface CompletedOrdersPage {
  orders: Order[];
  total: number;
  page: number;
  limit: number;
}

export interface CompletedOrdersSummary {
  orderCount: number;
  revenuePaise: number;
  averageOrderPaise: number;
  /** Money taken per method; each part of a split bill counts under its own method */
  collections: Record<string, { paise: number; bills: number }>;
  splitBills: number;
}

/** Drop empty filters so they don't reach the query string (or the cache key) */
const compactParams = (params: object) =>
  Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ""));

export const orderApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getOrders: builder.query<
      Order[],
      {
        status?: string;
        outletId?: string;
        /**
         * Bounded sets for live screens: "open" = orders still being worked on;
         * "live" = those plus orders cancelled since today's business day began (5 AM)
         */
        scope?: "open" | "live";
        excludeCompleted?: boolean;
        startDate?: string;
        endDate?: string;
        placedByName?: string;
        source?: string;
        paymentMethod?: string;
      } | void
    >({
      query: (params) => ({
        url: "/orders",
        method: "GET",
        params: params || undefined,
      }),
      transformResponse: (response: any) => response?.data ?? response ?? [],
      providesTags: ["Orders"],
    }),

    /** One page of completed orders; filters are applied by the server */
    getCompletedOrders: builder.query<CompletedOrdersPage, CompletedOrdersParams & { page: number; limit: number }>({
      query: (params) => ({
        url: "/orders/completed",
        method: "GET",
        params: compactParams(params),
      }),
      transformResponse: (response: any) => response?.data ?? response,
      providesTags: ["Orders"],
    }),

    /** Revenue, ticket count and collections for every completed order matching the filters */
    getCompletedOrdersSummary: builder.query<CompletedOrdersSummary, CompletedOrdersParams>({
      query: (params) => ({
        url: "/orders/completed/summary",
        method: "GET",
        params: compactParams(params),
      }),
      transformResponse: (response: any) => response?.data ?? response,
      providesTags: ["Orders"],
    }),

    /** One order with everything a receipt / KOT needs (outlet details, cashier) */
    getOrderById: builder.query<Order, string>({
      query: (id) => ({
        url: `/orders/${id}`,
        method: "GET",
      }),
      transformResponse: (response: any) => response?.data ?? response,
      providesTags: ["Orders"],
    }),

    getKitchenTickets: builder.query<Order[], void>({
      query: () => ({
        url: "/kitchen/tickets",
        method: "GET",
      }),
      transformResponse: (response: any) => response?.data ?? response ?? [],
      providesTags: ["KitchenTickets"],
    }),

    createOrder: builder.mutation<Order, CreateOrderPayload>({
      query: (body) => ({
        url: "/orders",
        method: "POST",
        body,
      }),
      transformResponse: (response: any) => response?.data || response,
      invalidatesTags: ["Orders", "KitchenTickets"],
    }),

    updateOrderStatus: builder.mutation<
      Order,
      {
        id: string;
        status: Order["status"];
        comment?: string;
        paymentMethod?: "CASH" | "CARD" | "UPI" | "SWIGGY" | "ZOMATO" | "EAZYDINER";
        /** Settle with a split instead of one paymentMethod */
        payments?: SplitPaymentPart[];
        /** Same key for retries of one settle attempt — the server never settles twice */
        idempotencyKey?: string;
        /** Settle even though a UTR / approval code was already used on another bill */
        allowDuplicateReference?: boolean;
        customerName?: string;
        customerPhone?: string;
        couponCode?: string;
        couponId?: string;
        discountAmount?: number;
        discountPaise?: number;
      }
    >({
      query: ({
        id,
        status,
        comment,
        paymentMethod,
        payments,
        idempotencyKey,
        allowDuplicateReference,
        customerName,
        customerPhone,
        couponCode,
        couponId,
        discountAmount,
        discountPaise,
      }) => ({
        url: `/orders/${id}/status`,
        method: "PATCH",
        body: {
          status,
          comment,
          paymentMethod,
          payments,
          idempotencyKey,
          allowDuplicateReference,
          customerName,
          customerPhone,
          couponCode,
          couponId,
          discountAmount,
          discountPaise,
        },
      }),
      transformResponse: (response: any) => response?.data || response,
      invalidatesTags: ["Orders", "KitchenTickets"],
    }),

    getWaitingAppOrders: builder.query<{ linked: boolean; orders: WaitingAppOrder[] }, string>({
      query: (outletId) => ({ url: "/aggregators/orders", headers: { "x-outlet-id": outletId } }),
      transformResponse: (response: any) => response?.data ?? response,
      providesTags: ["AppOrders"],
    }),

    // A failed answer also reloads the list: someone else may have answered first
    acceptAppOrder: builder.mutation<{ accepted: boolean }, { id: string; prepMinutes: number }>({
      query: ({ id, prepMinutes }) => ({ url: `/aggregators/orders/${id}/accept`, method: "POST", body: { prepMinutes } }),
      invalidatesTags: ["AppOrders", "Orders", "KitchenTickets"],
    }),

    rejectAppOrder: builder.mutation<{ rejected: boolean }, { id: string; reasonId: number }>({
      query: ({ id, reasonId }) => ({ url: `/aggregators/orders/${id}/reject`, method: "POST", body: { reasonId } }),
      invalidatesTags: ["AppOrders"],
    }),

    callSwiggySupport: builder.mutation<{ asked: boolean }, { id: string; remark: string }>({
      query: ({ id, remark }) => ({ url: `/aggregators/orders/${id}/support`, method: "POST", body: { remark } }),
    }),

    setServiceChargeWaiver: builder.mutation<Order, { id: string; waive: boolean; reason?: string }>({
      query: ({ id, waive, reason }) => ({
        url: `/orders/${id}/service-charge`,
        method: "PATCH",
        body: { waive, reason },
      }),
      transformResponse: (response: any) => response?.data || response,
      invalidatesTags: ["Orders", "KitchenTickets"],
    }),

    cancelOrderItem: builder.mutation<
      Order,
      { orderId: string; itemId: string; cancelQuantity?: number; reason: string }
    >({
      query: ({ orderId, itemId, cancelQuantity, reason }) => ({
        url: `/orders/${orderId}/items/${itemId}/cancel`,
        method: "POST",
        body: { cancelQuantity, reason },
      }),
      transformResponse: (response: any) => response?.data || response,
      invalidatesTags: ["Orders", "KitchenTickets"],
    }),
  }),
});

export const {
  useGetOrdersQuery,
  useGetCompletedOrdersQuery,
  useGetCompletedOrdersSummaryQuery,
  useLazyGetOrderByIdQuery,
  useGetKitchenTicketsQuery,
  useCreateOrderMutation,
  useUpdateOrderStatusMutation,
  useGetWaitingAppOrdersQuery,
  useAcceptAppOrderMutation,
  useRejectAppOrderMutation,
  useCallSwiggySupportMutation,
  useSetServiceChargeWaiverMutation,
  useCancelOrderItemMutation,
} = orderApi;

