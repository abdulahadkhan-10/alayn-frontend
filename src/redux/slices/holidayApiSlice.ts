import { baseApi } from "../store/baseApi";

export const holidayApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getHolidays: builder.query({
      query: () => ({
        url: "/outlets/holidays",
        method: "GET",
      }),
      providesTags: ["Holidays"],
    }),
    addClosedDays: builder.mutation({
      query: (body: { name: string; startDate: string; endDate: string }) => ({
        url: "/outlets/holidays",
        method: "POST",
        body,
      }),
      invalidatesTags: ["Holidays", "Dashboard"], // the forecast expects no sales on closed days
    }),
    // One closure can span several days (one row each): removed together, with a single message
    removeClosedDays: builder.mutation<null, string[]>({
      queryFn: async (ids, _api, _extra, baseQuery) => {
        const results = await Promise.all(ids.map((id) => baseQuery({ url: `/outlets/holidays/${id}`, method: "DELETE" })));
        const failed = results.find((r) => r.error);
        return failed?.error ? { error: failed.error } : { data: null };
      },
      invalidatesTags: ["Holidays", "Dashboard"],
    }),
    updateOperatingDays: builder.mutation({
      query: (body: { operatingDays: string[] }) => ({
        url: "/outlets/operating-days",
        method: "PATCH",
        body,
      }),
      invalidatesTags: ["Holidays", "Outlet"],
    }),
  }),
});

export const {
  useGetHolidaysQuery,
  useAddClosedDaysMutation,
  useRemoveClosedDaysMutation,
  useUpdateOperatingDaysMutation,
} = holidayApi;
