"use client";

import { useTabsPill } from "@/lib/useTabsPill";
import React, { useState, useEffect } from "react";
import PageHeader from "@/components/common/PageHeader";
import { useBranch } from "@/lib/BranchContext";
import { useAppSelector } from "@/redux/store/hooks";
import {
  useGetHolidaysQuery,
  useCreateHolidayMutation,
} from "@/redux/slices/holidayApiSlice";
import {
  useGetOutletsQuery,
  useUpdateTaxRatesMutation,
  useUpdateReceiptDetailsMutation,
  useUpdateLocationMutation,
  useResolveMapLinkMutation,
  useUpdateKitchenModeMutation,
  useUpdateTableOrderModeMutation,
  useUpdateAttendanceRulesMutation,
} from "@/redux/slices/outletApiSlice";
import {
  Palmtree,
  Calendar,
  Plus,
  Building2,
  ChefHat,
  Clock,
  Mail,
  Store,
  Percent,
  Receipt,
  QrCode,
  MapPin,
  Tag,
} from "lucide-react";
import CouponsSettingsTab from "./CouponsSettingsTab";
import ReportEmailsCard from "./ReportEmailsCard";
import SettingsSection, { SettingsOption } from "./SettingsSection";
import SkeletonCard from "@/components/ui/SkeletonCard";
import { toast } from "react-toastify";
import Skeleton, { SkeletonTheme } from "react-loading-skeleton";
import "react-loading-skeleton/dist/skeleton.css";

const KITCHEN_MODES = [
  { id: "KOT", title: "Printed slips", description: "Every order prints a paper slip (KOT) for the cooks." },
  { id: "KDS", title: "Kitchen screen", description: "Orders show on the Kitchen Dispatch page. No paper slips." },
  { id: "HYBRID", title: "Slips and screen", description: "Cooks get a paper slip, and orders also show on the Kitchen Dispatch page." },
] as const;

const FIELD_LABEL = "mb-1 block text-sm font-semibold text-slate-700";
const FIELD =
  "w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#1B2A4A] disabled:cursor-not-allowed disabled:bg-slate-100";
const SAVE_BUTTON =
  "inline-flex min-h-10 cursor-pointer items-center rounded-xl bg-[#1B2A4A] px-5 text-sm font-bold text-white transition-colors hover:bg-[#14203a] disabled:cursor-not-allowed disabled:opacity-50";

export default function SettingsPage() {
  const { activeBranch } = useBranch();
  const outletId = activeBranch?.id === "all" ? undefined : activeBranch?.id;
  const user = useAppSelector((state) => state.auth.user);
  const isManagerOrOwner =
    user?.role === "BUSINESS_OWNER" ||
    user?.role === "MANAGER" ||
    user?.role === "SUPER_ADMIN";

  const [activeTab, setActiveTab] = useState<"HOLIDAYS" | "GENERAL" | "COUPONS">("HOLIDAYS");
  const tabsBarRef = useTabsPill(activeTab);
  const [openSection, setOpenSection] = useState<string | null>(null);
  // Attendance rules are stored on the outlet in the backend so they apply to every employee's device
  const [earlyBufferMins, setEarlyBufferMins] = useState<number>(30);
  const [lateGraceMins, setLateGraceMins] = useState<number>(30);
  const [updateAttendanceRules, { isLoading: isUpdatingAttendanceRules }] = useUpdateAttendanceRulesMutation();
  const { data: holidaysData, isLoading } = useGetHolidaysQuery(outletId ? { outletId } : undefined);
  const [createHoliday, { isLoading: isCreatingHoliday }] = useCreateHolidayMutation();

  const { data: outletsData = [], isLoading: isOutletsLoading } = useGetOutletsQuery();
  const currentOutlet = outletsData.find((o) => o.id === activeBranch?.id) || outletsData[0];

  const [cgstInput, setCgstInput] = useState<string>("2.5");
  const [sgstInput, setSgstInput] = useState<string>("2.5");
  const [serviceTaxInput, setServiceTaxInput] = useState<string>("0.0");
  const [gstRegistrationType, setGstRegistrationType] = useState<"REGULAR" | "COMPOSITION" | "UNREGISTERED">("REGULAR");
  const [updateTaxRates, { isLoading: isUpdatingTax }] = useUpdateTaxRatesMutation();

  // Receipt Details State
  const [gstinInput, setGstinInput] = useState<string>("");
  const [outletPhoneInput, setOutletPhoneInput] = useState<string>("");
  const [taglineInput, setTaglineInput] = useState<string>("");
  const [footerInput, setFooterInput] = useState<string>("");
  const [upiIdInput, setUpiIdInput] = useState<string>("");
  const [updateReceiptDetails, { isLoading: isUpdatingReceipt }] = useUpdateReceiptDetailsMutation();

  // Kitchen Operating Mode State
  const [kitchenModeInput, setKitchenModeInput] = useState<"KOT" | "KDS" | "HYBRID">("HYBRID");
  const [updateKitchenMode, { isLoading: isUpdatingKitchenMode }] = useUpdateKitchenModeMutation();

  // Dining & Table Ordering Mode State
  const [tableOrderModeInput, setTableOrderModeInput] = useState<"WAITER_SERVICE" | "ORDER_AND_PAY">("WAITER_SERVICE");
  const [allowPayAtCounterInput, setAllowPayAtCounterInput] = useState<boolean>(true);
  const [updateTableOrderMode, { isLoading: isUpdatingTableOrderMode }] = useUpdateTableOrderModeMutation();

  // Geofence State
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [locationName, setLocationName] = useState<string | null>(null);
  const [addressSearchQuery, setAddressSearchQuery] = useState("");
  const [isSearchingAddress, setIsSearchingAddress] = useState(false);
  const [addressSearchResults, setAddressSearchResults] = useState<any[]>([]);
  const [geofenceRadius, setGeofenceRadius] = useState<number>(100);
  const [updateLocation, { isLoading: isUpdatingLocation }] = useUpdateLocationMutation();
  const [resolveMapLink] = useResolveMapLinkMutation();

  const fetchLocationName = async (lat: number, lng: number) => {
    try {
      setLocationName("Resolving address...");
      const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1&accept-language=en`);
      const data = await res.json();
      if (data && data.display_name) {
        setLocationName(data.display_name);
      } else {
        setLocationName("Address not found");
      }
    } catch (err) {
      setLocationName("Could not resolve address");
    }
  };

  useEffect(() => {
    if (!addressSearchQuery.trim()) {
      setAddressSearchResults([]);
      setIsSearchingAddress(false);
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearchingAddress(true);
      try {
        if (addressSearchQuery.includes('google.com') || addressSearchQuery.includes('goo.gl')) {
          const res = await resolveMapLink({ url: addressSearchQuery, outletId: currentOutlet?.id }).unwrap();
          if (res && res.lat && res.lng) {
            setLatitude(res.lat);
            setLongitude(res.lng);
            setLocationName(res.name || "Location from Google Maps");
            setAddressSearchResults([]);
            setAddressSearchQuery("");
            toast.info("Location found. Press Save location to keep it.");
          } else {
            toast.error("Could not extract coordinates from link.");
          }
        } else {
          const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(addressSearchQuery)}&limit=5&addressdetails=1&accept-language=en`);
          const data = await res.json();
          if (data && data.length > 0) {
            setAddressSearchResults(data);
          } else {
            setAddressSearchResults([]);
          }
        }
      } catch (err) {
        setAddressSearchResults([]);
        if (addressSearchQuery.includes('google.com') || addressSearchQuery.includes('goo.gl')) {
          toast.error("Failed to resolve Google Maps link.");
        }
      } finally {
        setIsSearchingAddress(false);
      }
    }, 600);

    return () => clearTimeout(timer);
  }, [addressSearchQuery]);

  useEffect(() => {
    if (currentOutlet) {
      setCgstInput(String(currentOutlet.cgstRateDecimal ?? 2.5));
      setSgstInput(String(currentOutlet.sgstRateDecimal ?? 2.5));
      setServiceTaxInput(String(currentOutlet.serviceTaxRateDecimal ?? 0.0));
      setGstRegistrationType((currentOutlet.gstRegistrationType as any) || "REGULAR");
      setGstinInput(currentOutlet.gstin || "");
      setOutletPhoneInput(currentOutlet.phone || "");
      setTaglineInput(currentOutlet.receiptTagline || "Serving joy every day.");
      setFooterInput(currentOutlet.receiptFooter || "Thanks for stopping by!\nWe hope to see you again soon!");
      setUpiIdInput(currentOutlet.upiId || "");
      setKitchenModeInput((currentOutlet as any).kitchenMode || "HYBRID");
      setTableOrderModeInput((currentOutlet as any).tableOrderMode || "WAITER_SERVICE");
      setAllowPayAtCounterInput((currentOutlet as any).allowPayAtCounter ?? true);
      setEarlyBufferMins(currentOutlet.earlyBufferMinutes ?? 30);
      setLateGraceMins(currentOutlet.lateGraceMinutes ?? 30);
      if (currentOutlet.latitude && currentOutlet.longitude) {
        setLatitude(Number(currentOutlet.latitude));
        setLongitude(Number(currentOutlet.longitude));
        fetchLocationName(Number(currentOutlet.latitude), Number(currentOutlet.longitude));
      } else {
        // Don't leave the previous outlet's spot on screen, where Save would copy it to this one
        setLatitude(null);
        setLongitude(null);
        setLocationName(null);
      }
      setGeofenceRadius(Number(currentOutlet.geofenceRadius) || 100);
    }
  }, [currentOutlet]);

  const holidays = holidaysData?.data || [];

  // Holiday Form State
  const [holidayForm, setHolidayForm] = useState({
    name: "",
    startDate: new Date().toISOString().split("T")[0],
    endDate: new Date().toISOString().split("T")[0],
    type: "FESTIVAL", // FESTIVAL | WEEKLY_CLOSED | MAINTENANCE
    description: "",
  });

  const handleCreateHoliday = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createHoliday(holidayForm).unwrap();
      setHolidayForm({
        name: "",
        startDate: new Date().toISOString().split("T")[0],
        endDate: new Date().toISOString().split("T")[0],
        type: "FESTIVAL",
        description: "",
      });
    } catch {
      // The app-wide message already says what went wrong
    }
  };

  const handleSaveTaxRates = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetOutletId = activeBranch?.id || "all";
    const cgst = parseFloat(cgstInput);
    const sgst = parseFloat(sgstInput);
    const serviceTax = parseFloat(serviceTaxInput) || 0;
    if (isNaN(cgst) || isNaN(sgst) || cgst < 0 || sgst < 0 || serviceTax < 0) {
      toast.error("Please enter valid positive tax percentage values.");
      return;
    }
    try {
      await updateTaxRates({
        outletId: targetOutletId,
        cgstRate: cgst,
        sgstRate: sgst,
        serviceTaxRate: serviceTax,
        gstRegistrationType,
      }).unwrap();
    } catch {
      // The app-wide message already says what went wrong
    }
  };

  const handleSaveReceiptDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetOutletId = activeBranch?.id || "all";
    try {
      await updateReceiptDetails({
        outletId: targetOutletId,
        gstin: gstinInput.trim() || undefined,
        phone: outletPhoneInput.trim() || undefined,
        receiptTagline: taglineInput.trim() || undefined,
        receiptFooter: footerInput.trim() || undefined,
        upiId: upiIdInput.trim() || undefined,
      }).unwrap();
    } catch {
      // The app-wide message already says what went wrong
    }
  };

  const handleSaveKitchenMode = async () => {
    try {
      await updateKitchenMode({ outletId: activeBranch?.id || "all", kitchenMode: kitchenModeInput }).unwrap();
    } catch {
      // The app-wide message already says what went wrong
    }
  };

  const handleSaveTableOrderMode = async () => {
    try {
      await updateTableOrderMode({
        outletId: activeBranch?.id || "all",
        tableOrderMode: tableOrderModeInput,
        allowPayAtCounter: allowPayAtCounterInput,
      }).unwrap();
    } catch {
      // The app-wide message already says what went wrong
    }
  };

  const handleSaveAttendanceRules = async (next: { earlyBufferMinutes: number; lateGraceMinutes: number }) => {
    const previous = { early: earlyBufferMins, grace: lateGraceMins };
    setEarlyBufferMins(next.earlyBufferMinutes);
    setLateGraceMins(next.lateGraceMinutes);
    const targetOutletId = activeBranch?.id || "all";
    try {
      await updateAttendanceRules({ outletId: targetOutletId, ...next }).unwrap();
    } catch {
      setEarlyBufferMins(previous.early);
      setLateGraceMins(previous.grace);
    }
  };

  const handleGetLocation = () => {
    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setLatitude(position.coords.latitude);
          setLongitude(position.coords.longitude);
          fetchLocationName(position.coords.latitude, position.coords.longitude);
        },
        () => {
          toast.error("Couldn't get your location. Allow location in your browser, or type the address.");
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
      );
    } else {
      toast.error("Geolocation is not supported by your browser.");
    }
  };

  const handleSaveLocation = async () => {
    const targetOutletId = activeBranch?.id || "all";
    if (latitude === null || longitude === null) {
      toast.error("Find your outlet first.");
      return;
    }
    try {
      await updateLocation({
        outletId: targetOutletId,
        latitude,
        longitude,
        geofenceRadius,
      }).unwrap();
    } catch {
      // The app-wide message already says what went wrong
    }
  };

  // The list shows what is saved, not what is being edited
  const scopeName = activeBranch?.id === "all" ? "all outlets" : currentOutlet?.name || activeBranch?.name || "your outlet";
  const savedTableMode = currentOutlet?.tableOrderMode || "WAITER_SERVICE";
  const savedKitchenMode = currentOutlet?.kitchenMode || "HYBRID";
  const tableModeChanged =
    tableOrderModeInput !== savedTableMode || allowPayAtCounterInput !== (currentOutlet?.allowPayAtCounter ?? true);
  const chargesGst = (currentOutlet?.gstRegistrationType || "REGULAR") === "REGULAR";
  const gstPercent = Number(currentOutlet?.cgstRateDecimal ?? 2.5) + Number(currentOutlet?.sgstRateDecimal ?? 2.5);
  const serviceChargePercent = Number(currentOutlet?.serviceTaxRateDecimal ?? 0);
  const taxSummary = [
    chargesGst ? `${Number(gstPercent.toFixed(2))}% GST` : "No GST",
    serviceChargePercent > 0 && `${serviceChargePercent}% service charge`,
  ].filter(Boolean).join(" + ");
  const gstinMissing = chargesGst && !currentOutlet?.gstin;
  const hasSavedLocation = !!(currentOutlet?.latitude && currentOutlet?.longitude);
  const section = (id: string) => ({
    id,
    open: openSection === id,
    onToggle: () => setOpenSection(openSection === id ? null : id),
  });

  return (
    <>
      <div className="max-w-[1500px] mx-auto space-y-6">
        {/* Header */}
        <PageHeader
          title="Settings"
          subtitle="Holidays, billing, kitchen and staff rules for your outlet."
          actions={
          <div ref={tabsBarRef} role="tablist" className="relative flex items-center gap-0.5 sm:gap-2 bg-slate-100 p-1 rounded-xl border border-slate-200">
            <span className="t-tabs-pill shadow-sm" aria-hidden="true" />
            <button
              role="tab"
              aria-selected={activeTab === "HOLIDAYS"}
              onClick={() => setActiveTab("HOLIDAYS")}
              className={`relative z-[1] inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer ${activeTab === "HOLIDAYS"
                  ? "text-[#D3232A]"
                  : "text-slate-600 hover:text-slate-900"
                }`}
            >
              <Palmtree className="h-4 w-4" />
              Holidays
            </button>
            <button
              role="tab"
              aria-selected={activeTab === "GENERAL"}
              onClick={() => setActiveTab("GENERAL")}
              className={`relative z-[1] inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer ${activeTab === "GENERAL"
                  ? "text-[#D3232A]"
                  : "text-slate-600 hover:text-slate-900"
                }`}
            >
              <Store className="h-4 w-4" />
              General
            </button>
            <button
              role="tab"
              aria-selected={activeTab === "COUPONS"}
              onClick={() => setActiveTab("COUPONS")}
              className={`relative z-[1] inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer ${activeTab === "COUPONS"
                  ? "text-[#D3232A]"
                  : "text-slate-600 hover:text-slate-900"
                }`}
            >
              <Tag className="h-4 w-4" />
              Coupons
            </button>
          </div>
          }
        />

        {activeTab === "HOLIDAYS" && (
          /* Outlet Holidays & Store Closures View */
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Create Holiday Form Card */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm h-fit space-y-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Palmtree className="h-5 w-5 text-amber-600" />
                  Add Store Holiday / Closure
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Configure festival closures, maintenance, or cafe off-days for {activeBranch?.name || "all branches"}.
                </p>
              </div>

              <form onSubmit={handleCreateHoliday} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Holiday Title <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={holidayForm.name}
                    onChange={(e) => setHolidayForm({ ...holidayForm, name: e.target.value })}
                    placeholder="e.g. Diwali Festival / Store Maintenance"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#D3232A]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Start Date <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="date"
                      required
                      value={holidayForm.startDate}
                      onChange={(e) => setHolidayForm({ ...holidayForm, startDate: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#D3232A]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                      End Date <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="date"
                      required
                      min={holidayForm.startDate}
                      value={holidayForm.endDate}
                      onChange={(e) => setHolidayForm({ ...holidayForm, endDate: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#D3232A]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Closure Category
                  </label>
                  <select
                    value={holidayForm.type}
                    onChange={(e) => setHolidayForm({ ...holidayForm, type: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#D3232A] bg-white"
                  >
                    <option value="FESTIVAL">Festival Holiday</option>
                    <option value="WEEKLY_CLOSED">Weekly Closed Day</option>
                    <option value="MAINTENANCE">Store Maintenance</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Notes / Description
                  </label>
                  <textarea
                    rows={2}
                    value={holidayForm.description}
                    onChange={(e) => setHolidayForm({ ...holidayForm, description: e.target.value })}
                    placeholder="Optional details for staff..."
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#D3232A]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isCreatingHoliday}
                  className="w-full flex items-center justify-center gap-2 bg-[#D3232A] hover:bg-[#b01e23] text-white font-bold py-2.5 px-4 rounded-xl shadow-sm transition-all cursor-pointer disabled:opacity-50 text-sm"
                >
                  <Plus className="h-4 w-4" />
                  {isCreatingHoliday ? "Saving..." : "Save Store Holiday"}
                </button>
              </form>
            </div>

            {/* Configured Holidays List */}
            <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col justify-between">
              <div>
                <div className="px-6 py-4 border-b border-slate-200 bg-slate-50/50 flex items-center justify-between">
                  <div>
                    <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                      <Calendar className="h-5 w-5 text-blue-600" />
                      Configured Outlet Holidays
                    </h3>
                    <p className="text-xs text-slate-500">
                      Active holiday calendar for {activeBranch?.name || "All Branches"}
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-slate-600 bg-slate-200/60 px-3 py-1 rounded-full">
                    {holidays.length} Total Holiday(s)
                  </span>
                </div>

                <div className="divide-y divide-slate-200">
                  {isLoading ? (
                    <SkeletonTheme baseColor="#E2E8F0" highlightColor="#F8FAFC">
                      {[1, 2, 3, 4].map((idx) => (
                        <div key={idx} className="p-5 flex items-center justify-between">
                          <div className="flex items-start gap-3.5 w-full">
                            <Skeleton width={40} height={40} borderRadius={12} />
                            <div className="space-y-2 flex-1">
                              <div className="flex items-center gap-2">
                                <Skeleton width={160} height={16} borderRadius={4} />
                                <Skeleton width={65} height={18} borderRadius={6} />
                              </div>
                              <Skeleton width={220} height={12} borderRadius={4} />
                            </div>
                          </div>
                        </div>
                      ))}
                    </SkeletonTheme>
                  ) : holidays.length === 0 ? (
                    <div className="p-8 text-center text-slate-500 space-y-2">
                      <Palmtree className="h-10 w-10 text-amber-500 mx-auto opacity-40" />
                      <p className="text-sm font-medium text-slate-900">No Store Holidays Configured Yet</p>
                      <p className="text-xs text-slate-500 max-w-sm mx-auto">
                        Use the form on the left to add festival closures, public holidays, or weekly off days for your cafe branch.
                      </p>
                    </div>
                  ) : (
                    holidays.map((item: any) => (
                      <div
                        key={item.id}
                        className="p-5 flex items-center justify-between hover:bg-slate-50/80 transition-colors"
                      >
                        <div className="flex items-start gap-3.5">
                          <div className="p-2.5 rounded-xl bg-amber-50 text-amber-700 border border-amber-200 mt-0.5">
                            <Palmtree className="h-5 w-5" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="text-sm font-bold text-slate-900">{item.name}</h4>
                              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800 bg-amber-100 border border-amber-200 px-2 py-0.5 rounded-md">
                                {item.type || "FESTIVAL"}
                              </span>
                            </div>
                            <div className="flex items-center gap-3 text-xs text-slate-500 mt-1">
                              <span className="flex items-center gap-1 font-medium text-slate-700">
                                <Calendar className="h-3.5 w-3.5 text-slate-400" />
                                {new Date(item.date).toLocaleDateString(undefined, {
                                  weekday: "short",
                                  day: "numeric",
                                  month: "short",
                                  year: "numeric",
                                })}
                              </span>
                              {item.outlet?.name && (
                                <span className="flex items-center gap-1 text-slate-500">
                                  <Building2 className="h-3.5 w-3.5 text-slate-400" />
                                  {item.outlet.name}
                                </span>
                              )}
                            </div>
                            {item.description && (
                              <p className="text-xs text-slate-500 mt-1.5">{item.description}</p>
                            )}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === "GENERAL" && isOutletsLoading && (
          <div className="space-y-3">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <SkeletonCard key={n} className="h-16" />
            ))}
          </div>
        )}

        {activeTab === "GENERAL" && !isOutletsLoading && (
          <div className="space-y-3">
            <p className="text-sm text-slate-600">
              These settings are for <span className="font-bold text-slate-900">{scopeName}</span>. Open one to change it.
            </p>
            <div className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
              {user?.role === "BUSINESS_OWNER" && (
                <SettingsSection
                  {...section("reports")}
                  icon={Mail}
                  title="Report emails"
                  help="Get your sales report by email every day, week or month."
                >
                  <ReportEmailsCard />
                </SettingsSection>
              )}

              <SettingsSection
                {...section("tables")}
                icon={QrCode}
                title="Table QR codes"
                help="What guests can do when they scan the QR on their table."
                value={savedTableMode === "ORDER_AND_PAY" ? "See menu and order" : "See menu only"}
              >
                <div className="space-y-4">
                  <div className="grid gap-3 md:grid-cols-2">
                    <SettingsOption
                      name="table-mode"
                      title="See menu only"
                      description="Guests read the menu on their phone. Your waiter takes the order."
                      checked={tableOrderModeInput === "WAITER_SERVICE"}
                      onSelect={() => setTableOrderModeInput("WAITER_SERVICE")}
                    />
                    <SettingsOption
                      name="table-mode"
                      title="See menu and order"
                      description="Guests order from their phone and it goes straight to the kitchen. They ask for the bill on the phone too, and your cashier confirms the payment."
                      checked={tableOrderModeInput === "ORDER_AND_PAY"}
                      onSelect={() => setTableOrderModeInput("ORDER_AND_PAY")}
                    />
                  </div>
                  {tableOrderModeInput === "ORDER_AND_PAY" && (
                    <label className="flex cursor-pointer items-start gap-3">
                      <input
                        type="checkbox"
                        checked={allowPayAtCounterInput}
                        onChange={(e) => setAllowPayAtCounterInput(e.target.checked)}
                        className="mt-0.5 h-4 w-4 shrink-0 accent-[#1B2A4A]"
                      />
                      <span className="text-sm text-slate-600">
                        <span className="block font-bold text-slate-900">Guests can also pay by cash or card at the counter</span>
                        If this is off, guests can only choose UPI.
                      </span>
                    </label>
                  )}
                  <button type="button" onClick={handleSaveTableOrderMode} disabled={isUpdatingTableOrderMode || !tableModeChanged} className={SAVE_BUTTON}>
                    {isUpdatingTableOrderMode ? "Saving..." : "Save"}
                  </button>
                </div>
              </SettingsSection>

              <SettingsSection
                {...section("kitchen")}
                icon={ChefHat}
                title="Kitchen orders"
                help="How new orders reach your kitchen."
                value={KITCHEN_MODES.find((m) => m.id === savedKitchenMode)?.title}
              >
                <div className="space-y-4">
                  <div className="grid gap-3 md:grid-cols-3">
                    {KITCHEN_MODES.map((mode) => (
                      <SettingsOption
                        key={mode.id}
                        name="kitchen-mode"
                        title={mode.title}
                        description={mode.description}
                        checked={kitchenModeInput === mode.id}
                        onSelect={() => setKitchenModeInput(mode.id)}
                      />
                    ))}
                  </div>
                  <button type="button" onClick={handleSaveKitchenMode} disabled={isUpdatingKitchenMode || kitchenModeInput === savedKitchenMode} className={SAVE_BUTTON}>
                    {isUpdatingKitchenMode ? "Saving..." : "Save"}
                  </button>
                </div>
              </SettingsSection>

              <SettingsSection
                {...section("tax")}
                icon={Percent}
                title="GST and service charge"
                help="What gets added to every bill."
                value={taxSummary}
              >
                <form onSubmit={handleSaveTaxRates} className="max-w-2xl space-y-4">
                  <div>
                    <label htmlFor="gst-type" className={FIELD_LABEL}>Your GST registration</label>
                    <select
                      id="gst-type"
                      value={gstRegistrationType}
                      onChange={(e) => setGstRegistrationType(e.target.value as typeof gstRegistrationType)}
                      className={`${FIELD} cursor-pointer`}
                    >
                      <option value="REGULAR">Regular: GST is added to bills</option>
                      <option value="COMPOSITION">Composition scheme: no GST on bills</option>
                      <option value="UNREGISTERED">Not registered: no GST on bills</option>
                    </select>
                    {gstRegistrationType !== "REGULAR" && (
                      <p className="mt-1.5 text-sm text-amber-800">
                        By law you can&apos;t charge GST with this choice. Bills will say &quot;Bill of Supply&quot;.
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    {gstRegistrationType === "REGULAR" && (
                      <>
                        <div>
                          <label htmlFor="cgst" className={FIELD_LABEL}>CGST %</label>
                          <input id="cgst" type="number" step="0.01" min="0" max="50" required value={cgstInput} onChange={(e) => setCgstInput(e.target.value)} className={FIELD} />
                        </div>
                        <div>
                          <label htmlFor="sgst" className={FIELD_LABEL}>SGST %</label>
                          <input id="sgst" type="number" step="0.01" min="0" max="50" required value={sgstInput} onChange={(e) => setSgstInput(e.target.value)} className={FIELD} />
                        </div>
                      </>
                    )}
                    <div>
                      <label htmlFor="service-charge" className={FIELD_LABEL}>Service charge %</label>
                      <input id="service-charge" type="number" step="0.01" min="0" max="50" value={serviceTaxInput} onChange={(e) => setServiceTaxInput(e.target.value)} className={FIELD} />
                    </div>
                  </div>
                  <p className="text-sm text-slate-600">
                    Service charge is for dine-in only, and guests can ask you to remove it. Put 0 for none.
                    {gstRegistrationType === "REGULAR" && " GST is charged on it too, as the law requires."}
                  </p>
                  <button type="submit" disabled={isUpdatingTax} className={SAVE_BUTTON}>
                    {isUpdatingTax ? "Saving..." : "Save"}
                  </button>
                </form>
              </SettingsSection>

              <SettingsSection
                {...section("bill")}
                icon={Receipt}
                title="Printed bill"
                help="Your details and messages on the customer's bill."
                value={gstinMissing ? "GSTIN not added" : undefined}
                attention
              >
                <form onSubmit={handleSaveReceiptDetails} className="max-w-2xl space-y-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="gstin" className={FIELD_LABEL}>GSTIN</label>
                      <input id="gstin" type="text" value={gstinInput} onChange={(e) => setGstinInput(e.target.value)} className={FIELD} placeholder="Your 15-character GST number" />
                    </div>
                    <div>
                      <label htmlFor="outlet-phone" className={FIELD_LABEL}>Phone number</label>
                      <input id="outlet-phone" type="tel" value={outletPhoneInput} onChange={(e) => setOutletPhoneInput(e.target.value)} className={FIELD} placeholder="Number guests can call" />
                    </div>
                    <div>
                      <label htmlFor="upi-id" className={FIELD_LABEL}>UPI ID</label>
                      <input id="upi-id" type="text" value={upiIdInput} onChange={(e) => setUpiIdInput(e.target.value)} className={FIELD} placeholder="name@bank" />
                      <p className="mt-1 text-sm text-slate-500">UPI payments from the bill and table QR go here.</p>
                    </div>
                    <div>
                      <label htmlFor="tagline" className={FIELD_LABEL}>Line under your name</label>
                      <input id="tagline" type="text" value={taglineInput} onChange={(e) => setTaglineInput(e.target.value)} className={FIELD} placeholder="Serving joy every day." />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="bill-footer" className={FIELD_LABEL}>Message at the bottom</label>
                    <textarea id="bill-footer" rows={2} value={footerInput} onChange={(e) => setFooterInput(e.target.value)} className={FIELD} placeholder="Thanks for stopping by!" />
                  </div>
                  <button type="submit" disabled={isUpdatingReceipt} className={SAVE_BUTTON}>
                    {isUpdatingReceipt ? "Saving..." : "Save"}
                  </button>
                </form>
              </SettingsSection>

              <SettingsSection
                {...section("clockin")}
                icon={Clock}
                title="Staff clock-in"
                help="When and where staff can mark their attendance."
                value={hasSavedLocation ? `Within ${currentOutlet?.geofenceRadius || 100} m of the outlet` : "From anywhere"}
              >
                <div className="max-w-2xl space-y-6">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="early-clock-in" className={FIELD_LABEL}>Staff can clock in up to</label>
                      <select
                        id="early-clock-in"
                        value={earlyBufferMins}
                        disabled={!isManagerOrOwner || isUpdatingAttendanceRules}
                        onChange={(e) => handleSaveAttendanceRules({ earlyBufferMinutes: Number(e.target.value), lateGraceMinutes: lateGraceMins })}
                        className={`${FIELD} cursor-pointer`}
                      >
                        {[15, 20, 25, 30, 45, 60].map((m) => (
                          <option key={m} value={m}>{m} minutes before their shift</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="late-grace" className={FIELD_LABEL}>Marked late after</label>
                      <select
                        id="late-grace"
                        value={lateGraceMins}
                        disabled={!isManagerOrOwner || isUpdatingAttendanceRules}
                        onChange={(e) => handleSaveAttendanceRules({ earlyBufferMinutes: earlyBufferMins, lateGraceMinutes: Number(e.target.value) })}
                        className={`${FIELD} cursor-pointer`}
                      >
                        {[5, 10, 15, 20, 30].map((m) => (
                          <option key={m} value={m}>{m} minutes from shift start</option>
                        ))}
                      </select>
                    </div>
                    <p className="text-sm text-slate-500 sm:col-span-2">These two save as soon as you pick one.</p>
                  </div>

                  <div className="space-y-4 border-t border-slate-200 pt-5">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">Outlet location</h3>
                      <p className="mt-0.5 text-sm text-slate-600">
                        Once this is saved, staff can only clock in and out near this spot, with location turned on.
                      </p>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3 text-sm">
                      {latitude !== null && longitude !== null ? (
                        <>
                          <p className="font-semibold text-slate-900">{locationName || "Location set"}</p>
                          <a
                            href={`https://www.google.com/maps?q=${latitude},${longitude}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-semibold text-blue-700 hover:underline"
                          >
                            Check on Google Maps
                          </a>
                        </>
                      ) : (
                        <p className="text-slate-600">No location yet, so staff can clock in from anywhere.</p>
                      )}
                    </div>
                    <div>
                      <label htmlFor="outlet-address" className={FIELD_LABEL}>Find your outlet</label>
                      <div className="relative">
                        <input
                          id="outlet-address"
                          type="text"
                          placeholder="Type the address or paste a Google Maps link"
                          value={addressSearchQuery}
                          onChange={(e) => setAddressSearchQuery(e.target.value)}
                          className={FIELD}
                        />
                        {isSearchingAddress && (
                          <span className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin rounded-full border-2 border-slate-300 border-t-[#D3232A]" />
                        )}
                      </div>
                      {addressSearchResults.length > 0 && (
                        <ul className="mt-2 max-h-48 overflow-y-auto rounded-xl border border-slate-200 bg-white">
                          {addressSearchResults.map((result, idx) => (
                            <li key={idx} className="border-b border-slate-100 last:border-b-0">
                              <button
                                type="button"
                                onClick={() => {
                                  setLatitude(Number(result.lat));
                                  setLongitude(Number(result.lon));
                                  setLocationName(result.display_name);
                                  setAddressSearchResults([]);
                                  setAddressSearchQuery("");
                                }}
                                className="w-full cursor-pointer px-3 py-2 text-left text-sm hover:bg-slate-50"
                              >
                                <span className="block font-semibold text-slate-900">{result.name || "Location"}</span>
                                <span className="block truncate text-slate-500" title={result.display_name}>{result.display_name}</span>
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                      <button type="button" onClick={handleGetLocation} className="mt-2 inline-flex cursor-pointer items-center gap-1.5 text-sm font-semibold text-blue-700 hover:underline">
                        <MapPin className="h-4 w-4" aria-hidden="true" />
                        I&apos;m at the outlet now, use my location
                      </button>
                    </div>
                    <div className="sm:w-1/2 sm:pr-2">
                      <label htmlFor="clock-in-distance" className={FIELD_LABEL}>How close staff must be</label>
                      <select id="clock-in-distance" value={geofenceRadius} onChange={(e) => setGeofenceRadius(Number(e.target.value))} className={`${FIELD} cursor-pointer`}>
                        {[50, 100, 200, 500].map((m) => (
                          <option key={m} value={m}>Within {m} metres</option>
                        ))}
                      </select>
                    </div>
                    <button type="button" onClick={handleSaveLocation} disabled={isUpdatingLocation || latitude === null} className={SAVE_BUTTON}>
                      {isUpdatingLocation ? "Saving..." : "Save location"}
                    </button>
                  </div>
                </div>
              </SettingsSection>
            </div>
          </div>
        )}

        {/* Customer Coupons Tab Content */}
        {activeTab === "COUPONS" && <CouponsSettingsTab />}
      </div>
    </>
  );
}
