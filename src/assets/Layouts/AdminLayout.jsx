import React, { useState } from "react";
import { Outlet } from "react-router-dom";
import AdminSidebar from "../components/admin/AdminSidebar";
import AdminHeader from "../components/admin/AdminHeader";

export default function AdminLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false); // Mobile drawer state
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false); // Desktop collapse state

  return (
    <div className="min-h-screen bg-[#f4f7fe] flex text-slate-900 font-sans antialiased print:bg-white print:block print:min-h-0 print:p-0 print:m-0">
      {/* Sidebar Component (Hidden in Print) */}
      <div className="print:hidden">
        <AdminSidebar
          sidebarOpen={sidebarOpen}
          setSidebarOpen={setSidebarOpen}
          sidebarCollapsed={sidebarCollapsed}
          setSidebarCollapsed={setSidebarCollapsed}
        />
      </div>

      {/* Main Wrapper */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen print:min-h-0 print:block print:w-full print:m-0 print:p-0">
        {/* Header Component (Hidden in Print) */}
        <div className="print:hidden">
          <AdminHeader
            setSidebarOpen={setSidebarOpen}
            sidebarCollapsed={sidebarCollapsed}
          />
        </div>

        {/* Page Content Outlet with Generous Padding */}
        <main className="flex-1 p-5 sm:p-8 lg:p-9 overflow-y-auto print:p-0 print:m-0 print:w-full print:overflow-visible print:block">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
