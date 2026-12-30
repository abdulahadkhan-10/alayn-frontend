import { Middleware, isFulfilled, isRejected } from "@reduxjs/toolkit";
import { showToast } from "@/lib/toast";
import { CLOCK_IN_CONFIRMATION_REQUIRED } from "@/lib/attendance";
import { formatPONumber } from "@/lib/poNumber";

// Human-friendly success messages for RTK Query mutations across Alayn platform
const mutationSuccessMessages: Record<string, { title: string; message?: string }> = {
  // Auth
  login: { title: "Welcome back!", message: "Login successful." },
  register: { title: "Registration Successful!", message: "Account created successfully." },
  updateProfile: { title: "Profile Updated", message: "Your profile details have been saved." },
  changePassword: { title: "Password Changed", message: "Your account password has been updated." },
  logout: { title: "Logged Out", message: "You have been logged out securely." },

  // Outlets
  createOutlet: { title: "Outlet Created!", message: "New branch outlet added successfully." },
  updateTaxRates: { title: "GST and service charge saved" },
  updateReceiptDetails: { title: "Printed bill saved" },
  updateKitchenMode: { title: "Kitchen orders saved" },
  updateTableOrderMode: { title: "Table QR codes saved" },
  updateAttendanceRules: { title: "Clock-in times saved" },
  updateLocation: { title: "Outlet location saved" },

  // Employees & Workforce
  createEmployee: { title: "Employee Added", message: "New employee profile registered successfully." },
  updateEmployee: { title: "Employee Updated", message: "Employee profile details updated." },
  bulkUploadEmployees: { title: "Bulk Upload Complete", message: "Employee directory records imported." },
  createLeaveRequest: { title: "Leave Requested", message: "Your leave application has been submitted." },
  updateLeaveStatus: { title: "Leave Status Updated", message: "Leave request status updated." },

  // Shifts & Rosters & Attendance
  createShift: { title: "Shift Created", message: "New work shift schedule configured." },
  assignShift: { title: "Shift Assigned", message: "Employee shift assignment recorded." },
  requestSwap: { title: "Shift Swap Requested", message: "Your colleague has to accept it first." },
  updateSwapStatus: { title: "Swap Status Updated", message: "Shift swap request processed." },
  respondToSwap: { title: "Answer saved" },
  setWeeklyRoster: { title: "Weekly Roster Saved", message: "Staff weekly roster configuration updated." },
  clockIn: { title: "Clock In Recorded", message: "Attendance check-in logged." },
  clockOut: { title: "Clock Out Recorded", message: "Attendance check-out logged." },

  // Menu Management
  createCategory: { title: "Category Created", message: "New menu category added." },
  createMenuItem: { title: "Menu Item Created", message: "New dish added to dining menu." },
  updateMenuItem: { title: "Menu Item Updated", message: "Dish details updated." },
  toggleMenuItemStatus: { title: "Item Status Toggled", message: "Menu availability updated." },

  // Inventory & Procurement
  createItem: { title: "Item added" },
  adjustStock: { title: "Stock updated" },
  logWaste: { title: "Waste Logged", message: "Inventory waste record created." },
  createSupplier: { title: "Supplier added" },
  updateSupplier: { title: "Supplier saved" },
  deleteSupplier: { title: "Supplier deleted" },
  createPurchaseOrder: { title: "Purchase order created" },
  receivePOItem: { title: "Delivery received", message: "Your stock is updated." },
  cancelPurchaseOrder: { title: "Order cancelled" },
  closePurchaseOrder: { title: "Order closed" },

  // Orders
  updateOrderStatus: { title: "Order Status Updated", message: "Kitchen order status updated." },
  acceptAppOrder: { title: "Order Accepted", message: "Sent to the kitchen." },
  rejectAppOrder: { title: "Order Rejected" },
  callSwiggySupport: { title: "Swiggy Support Contacted", message: "Keep your phone close, they may call you." },

  recordStockCount: { title: "Count saved" },
  // Closed days
  addClosedDays: { title: "Closed Days Saved", message: "The sales forecast will expect no sales then." },
  removeClosedDays: { title: "Closed Days Removed", message: "The sales forecast will count on normal sales again." },
  updateOperatingDays: { title: "Operating Days Saved", message: "Branch opening schedule saved." },
};

/** Plain titles for failures where the generated one reads badly ("Receive P O Item Failed") */
const mutationFailedTitles: Record<string, string> = {
  createItem: "Item not added",
  adjustStock: "Stock not updated",
  recordStockCount: "Count not saved",
  createSupplier: "Supplier not added",
  updateSupplier: "Supplier not saved",
  deleteSupplier: "Supplier not deleted",
  createPurchaseOrder: "Order not created",
  receivePOItem: "Stock not added",
  cancelPurchaseOrder: "Order not cancelled",
  closePurchaseOrder: "Order not closed",
};

function formatEndpointTitle(endpointName: string): string {
  if (!endpointName) return "Action Completed";
  const result = endpointName.replace(/([A-Z])/g, " $1");
  return result.charAt(0).toUpperCase() + result.slice(1);
}

function extractErrorMessage(action: any): string {
  const payload = action.payload;
  if (!payload) return action.error?.message || "An unexpected error occurred.";

  if (typeof payload === "string") return payload;
  if (typeof payload?.data?.message === "string") return payload.data.message;
  if (typeof payload?.data?.error === "string") return payload.data.error;
  if (typeof payload?.data?.error?.message === "string") return payload.data.error.message;
  if (typeof payload?.error === "string") return payload.error;
  if (typeof payload?.message === "string") return payload.message;

  return action.error?.message || "Operation failed.";
}

export const rtkQueryToastMiddleware: Middleware = () => (next) => (action: any) => {
  const isMutation = action?.meta?.arg?.type === "mutation";
  const endpointName = action?.meta?.arg?.endpointName;

  // Ignore internal/silent background mutations to avoid spamming the user
  // (the Swiggy & Zomato screen shows its own result: a menu with problems is a "success" that sent nothing; the POS
  // shows its own message with the ticket number; report emails save three schedules at once and show one message; staff import and group shifts say who was left out)
  const silentEndpoints = ["refreshToken", "markAsRead", "markAllAsRead", "deleteNotification", "pushAppMenu", "setAppStoreOpen", "createOrder", "saveReportSchedule", "sendTestReportEmail", "resolveMapLink", "bulkUploadEmployees", "assignShift"];
  if (silentEndpoints.includes(endpointName)) {
    return next(action);
  }

  if (isMutation) {
    if (isFulfilled(action)) {
      const customMsg = mutationSuccessMessages[endpointName];
      const poRef = endpointName === "createPurchaseOrder" ? formatPONumber(action.payload ?? {}) : null;
      if (action.payload?.appWarning) {
        showToast.warning("Please check the app", action.payload.appWarning);
      } else if (poRef) {
        showToast.success("Purchase order created", poRef);
      } else if (customMsg) {
        showToast.success(customMsg.title, customMsg.message);
      } else {
        const title = `${formatEndpointTitle(endpointName)} Successful`;
        const msg = action.payload?.message || action.payload?.data?.message || "Operation completed successfully.";
        showToast.success(title, msg);
      }
    } else if (isRejected(action)) {
      if (endpointName === "logout") {
        return next(action);
      }
      // Not a failure: the page asks the user "Clock in anyway?" (holiday / closed day / weekly off)
      if (action.payload?.data?.error?.code === CLOCK_IN_CONFIRMATION_REQUIRED) {
        return next(action);
      }
      // A Basic outlet tried something that is part of Alayn Pro: say so, not "failed"
      if (action.payload?.data?.error?.code === "PLAN_UPGRADE_REQUIRED") {
        showToast.error("Part of Alayn Pro", extractErrorMessage(action));
        return next(action);
      }
      const title = mutationFailedTitles[endpointName] ?? `${formatEndpointTitle(endpointName)} Failed`;
      const errorMsg = extractErrorMessage(action);
      showToast.error(title, errorMsg);
    }
  }

  return next(action);
};
