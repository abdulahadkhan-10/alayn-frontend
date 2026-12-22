"use client";

import React, { useState } from "react";
import { Headset } from "lucide-react";
import { useCallSwiggySupportMutation } from "@/redux/slices/orderApiSlice";

// The only reasons Swiggy takes, in Wera's exact words, with what staff would call them
const REASONS = [
  { remark: "Item is out of stock", label: "Item out of stock" },
  { remark: "Where is Delivery Executive", label: "Rider has not come" },
  { remark: "Delay in order preparation", label: "Food will be late" },
  { remark: "Special instructions confirmation", label: "Question about the customer's note" },
  { remark: "Add-on(s)/Variant(s) is not specified", label: "Size or extra is missing" },
  { remark: "Price(s) is incorrect", label: "Wrong price" },
  { remark: "Report Delivery Executive behaviour", label: "Complaint about the rider" },
  { remark: "Some other reason", label: "Something else" },
];

/** Restaurants can't cancel a Swiggy order once it is accepted, so this is how they get help with one */
export default function SwiggySupport({ appOrderId }: { appOrderId: string }) {
  const [callSupport, { isLoading }] = useCallSwiggySupportMutation();
  const [choosing, setChoosing] = useState(false);

  if (!choosing) {
    return (
      <button
        type="button"
        onClick={() => setChoosing(true)}
        className="h-11 w-full inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 text-[#1B2A4A] hover:bg-slate-50 text-sm font-bold transition cursor-pointer"
      >
        <Headset aria-hidden className="w-4 h-4" />
        Contact Swiggy Support
      </button>
    );
  }
  return (
    <div className="space-y-2">
      <p className="text-sm font-semibold text-[#1B2A4A]">What do you need help with?</p>
      <div className="flex flex-wrap gap-2">
        {REASONS.map(({ remark, label }) => (
          <button
            key={remark}
            type="button"
            disabled={isLoading}
            onClick={() => callSupport({ id: appOrderId, remark }).unwrap().then(() => setChoosing(false), () => {})}
            className="h-10 px-3 rounded-lg border border-slate-300 hover:bg-slate-50 text-slate-800 text-sm font-semibold transition cursor-pointer disabled:opacity-60"
          >
            {label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setChoosing(false)}
          className="h-10 px-3 rounded-lg text-slate-700 hover:bg-slate-100 text-sm font-semibold transition cursor-pointer"
        >
          Back
        </button>
      </div>
    </div>
  );
}
