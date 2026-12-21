import { baseApi } from "../store/baseApi";

export interface ModifierItem {
  id?: string;
  groupId?: string;
  name: string;
  price: number;
  pricePaise?: number;
  isVeg?: boolean;
  dietaryType?: "VEG" | "NON_VEG" | "VEGAN";
  isActive?: boolean;
  sortOrder?: number;
}

export interface ModifierGroup {
  id: string;
  name: string;
  description?: string;
  minSelection: number;
  maxSelection?: number | null;
  isActive: boolean;
  outletId?: string | null;
  modifiers: ModifierItem[];
  itemCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface MenuItem {
  id: string;
  name: string;
  description?: string;
  price: number;
  /** Swiggy / Zomato price; null = same as price */
  appPrice?: number | null;
  imageUrl?: string;
  isVeg?: boolean;
  dietaryType?: "VEG" | "NON_VEG" | "VEGAN";
  isAvailable: boolean;
  categoryId: string;
  outletId?: string;
  outletIds?: string[];
  outlets?: { outletId: string; isActive: boolean }[];
  modifierGroups?: ModifierGroup[];
  modifierGroupIds?: string[];
  category?: {
    id: string;
    name: string;
  };
  createdAt?: string;
  updatedAt?: string;
}

export type DeliveryApp = "SWIGGY" | "ZOMATO";

export interface AppMenuStatus {
  linked: boolean;
  apps: { app: DeliveryApp; lastPush: { requestId: string | null; at: string } | null }[];
}

export interface AppMenuResult {
  state: "ACCEPTED" | "REFUSED" | "UNKNOWN";
  reasons: string[];
}

export interface MenuCategory {
  id: string;
  name: string;
  description?: string;
  outletId?: string;
  items?: MenuItem[];
}

export const menuApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getMenuItems: builder.query<MenuItem[], { categoryId?: string; search?: string; isAvailable?: boolean | string; isVeg?: boolean | string; dietaryType?: string } | void>({
      query: (params) => ({
        url: "/menu/items",
        method: "GET",
        params: params || undefined,
      }),
      transformResponse: (response: any) => (response?.data ?? response ?? []) as MenuItem[],
      providesTags: ["MenuItems"],
    }),

    getCategories: builder.query<MenuCategory[], void>({
      query: () => ({
        url: "/menu/categories",
        method: "GET",
      }),
      transformResponse: (response: any) => (response?.data ?? response ?? []) as MenuCategory[],
      providesTags: ["MenuCategories"],
    }),

    createCategory: builder.mutation<MenuCategory, { name: string; description?: string; outletId?: string }>({
      query: ({ outletId, ...body }) => ({
        url: "/menu/categories",
        method: "POST",
        body,
        headers: outletId ? { "x-outlet-id": outletId } : undefined,
      }),
      transformResponse: (response: any) => response?.data ?? response,
      invalidatesTags: ["MenuCategories"],
    }),

    updateCategory: builder.mutation<MenuCategory, { id: string; name: string }>({
      query: ({ id, ...body }) => ({
        url: `/menu/categories/${id}`,
        method: "PATCH",
        body,
      }),
      transformResponse: (response: any) => response?.data ?? response,
      invalidatesTags: ["MenuCategories", "MenuItems"],
    }),

    deleteCategory: builder.mutation<{ success: boolean; message?: string }, { id: string }>({
      query: ({ id }) => ({
        url: `/menu/categories/${id}`,
        method: "DELETE",
      }),
      transformResponse: (response: any) => response?.data ?? response,
      invalidatesTags: ["MenuCategories", "MenuItems"],
    }),

    createMenuItem: builder.mutation<MenuItem, Partial<MenuItem> & { outletId?: string }>({
      query: ({ outletId, ...body }) => ({
        url: "/menu/items",
        method: "POST",
        body,
        headers: outletId ? { "x-outlet-id": outletId } : undefined,
      }),
      transformResponse: (response: any) => response?.data ?? response,
      invalidatesTags: ["MenuItems"],
    }),

    updateMenuItem: builder.mutation<MenuItem, { id: string; data: Partial<MenuItem> }>({
      query: ({ id, data }) => ({
        url: `/menu/items/${id}`,
        method: "PATCH",
        body: data,
      }),
      transformResponse: (response: any) => response?.data ?? response,
      invalidatesTags: ["MenuItems"],
    }),

    toggleMenuItemStatus: builder.mutation<MenuItem & { warning?: string | null }, { id: string; isAvailable: boolean; outletId?: string }>({
      query: ({ id, isAvailable, outletId }) => ({
        url: `/menu/items/${id}/status`,
        method: "PATCH",
        body: { isAvailable },
        headers: outletId ? { "x-outlet-id": outletId } : undefined,
      }),
      transformResponse: (response: any) => response?.data ?? response,
      invalidatesTags: ["MenuItems"],
    }),

    deleteMenuItem: builder.mutation<{ success: boolean; message?: string }, { id: string; outletId?: string }>({
      query: ({ id, outletId }) => ({
        url: `/menu/items/${id}`,
        method: "DELETE",
        headers: outletId ? { "x-outlet-id": outletId } : undefined,
      }),
      transformResponse: (response: any) => response?.data ?? response,
      invalidatesTags: ["MenuItems"],
    }),

    // ── Modifier Groups ──
    getModifierGroups: builder.query<ModifierGroup[], { outletId?: string } | void>({
      query: (params) => ({
        url: "/menu/modifier-groups",
        method: "GET",
        headers: params?.outletId ? { "x-outlet-id": params.outletId } : undefined,
      }),
      transformResponse: (response: any) => (response?.data ?? response ?? []) as ModifierGroup[],
      providesTags: ["ModifierGroups"],
    }),

    createModifierGroup: builder.mutation<ModifierGroup, Partial<ModifierGroup> & { outletId?: string }>({
      query: ({ outletId, ...body }) => ({
        url: "/menu/modifier-groups",
        method: "POST",
        body,
        headers: outletId ? { "x-outlet-id": outletId } : undefined,
      }),
      transformResponse: (response: any) => response?.data ?? response,
      invalidatesTags: ["ModifierGroups", "MenuItems"],
    }),

    updateModifierGroup: builder.mutation<ModifierGroup, { id: string; data: Partial<ModifierGroup>; outletId?: string }>({
      query: ({ id, data, outletId }) => ({
        url: `/menu/modifier-groups/${id}`,
        method: "PATCH",
        body: data,
        headers: outletId ? { "x-outlet-id": outletId } : undefined,
      }),
      transformResponse: (response: any) => response?.data ?? response,
      invalidatesTags: ["ModifierGroups", "MenuItems"],
    }),

    deleteModifierGroup: builder.mutation<{ success: boolean; message?: string }, { id: string; outletId?: string }>({
      query: ({ id, outletId }) => ({
        url: `/menu/modifier-groups/${id}`,
        method: "DELETE",
        headers: outletId ? { "x-outlet-id": outletId } : undefined,
      }),
      transformResponse: (response: any) => response?.data ?? response,
      invalidatesTags: ["ModifierGroups", "MenuItems"],
    }),

    // ── Swiggy & Zomato ──
    getAppMenuStatus: builder.query<AppMenuStatus, string>({
      query: (outletId) => ({ url: "/aggregators", headers: { "x-outlet-id": outletId } }),
      transformResponse: (response: any) => response?.data ?? response,
      providesTags: ["AppMenu"],
    }),

    pushAppMenu: builder.mutation<{ sent: boolean; problems: string[] }, { outletId: string; app: DeliveryApp }>({
      query: ({ outletId, app }) => ({
        url: `/aggregators/${app}/menu`,
        method: "POST",
        headers: { "x-outlet-id": outletId },
      }),
      transformResponse: (response: any) => response?.data ?? response,
      invalidatesTags: ["AppMenu"],
    }),

    // `sentAt` is not sent: it makes each newly sent menu a new question
    getAppMenuResult: builder.query<AppMenuResult, { outletId: string; app: DeliveryApp; sentAt?: string }>({
      query: ({ outletId, app }) => ({ url: `/aggregators/${app}/menu`, headers: { "x-outlet-id": outletId } }),
      transformResponse: (response: any) => response?.data ?? response,
    }),

    getAppStoreOpen: builder.query<{ open: boolean | null }, { outletId: string; app: DeliveryApp }>({
      query: ({ outletId, app }) => ({ url: `/aggregators/${app}/store`, headers: { "x-outlet-id": outletId } }),
      transformResponse: (response: any) => response?.data ?? response,
    }),

    setAppStoreOpen: builder.mutation<{ open: boolean }, { outletId: string; app: DeliveryApp; open: boolean }>({
      query: ({ outletId, app, open }) => ({
        url: `/aggregators/${app}/store`,
        method: "POST",
        body: { open },
        headers: { "x-outlet-id": outletId },
      }),
      transformResponse: (response: any) => response?.data ?? response,
    }),
  }),
});


export const {
  useGetMenuItemsQuery,
  useGetCategoriesQuery,
  useCreateCategoryMutation,
  useUpdateCategoryMutation,
  useDeleteCategoryMutation,
  useCreateMenuItemMutation,
  useUpdateMenuItemMutation,
  useToggleMenuItemStatusMutation,
  useDeleteMenuItemMutation,
  useGetModifierGroupsQuery,
  useCreateModifierGroupMutation,
  useUpdateModifierGroupMutation,
  useDeleteModifierGroupMutation,
  useGetAppMenuStatusQuery,
  usePushAppMenuMutation,
  useGetAppMenuResultQuery,
  useGetAppStoreOpenQuery,
  useSetAppStoreOpenMutation,
} = menuApi;

