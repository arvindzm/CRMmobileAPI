import React, { useEffect, useState } from "react";
import { Navigate, Outlet } from "react-router-dom";
import api from "./services/api";

const getDestinationDashboard = (user) => {
  if (
    user.role === "admin" &&
    (user.loginId === "123654" || user.accountType === "system_admin")
  ) {
    return "/admin/dashboard";
  }
  if (user.role === "associate") {
    return "/associate/dashboard";
  }
  if (user.role === "customer") {
    return "/customer/dashboard";
  }
  return "/office/dashboard";
};

export default function ProtectedRoute({ allowedRole }) {
  const [status, setStatus] = useState("checking");
  const [redirectPath, setRedirectPath] = useState(null);

  useEffect(() => {
    let isMounted = true;

    const verifyUser = async () => {
      const token = localStorage.getItem("token");

      if (!token) {
        if (isMounted) setStatus("unauthorized");
        return;
      }

      try {
        const response = await api.get("/auth/me");
        const user = response.data?.user;

        if (!user) {
          localStorage.removeItem("token");
          localStorage.removeItem("currentUser");
          if (isMounted) setStatus("unauthorized");
          return;
        }

        localStorage.setItem("currentUser", JSON.stringify(user));

        const isSystemAdmin =
          user.role === "admin" &&
          (user.loginId === "123654" || user.accountType === "system_admin");

        const isOfficeUser =
          user.accountType === "office_user" ||
          (!isSystemAdmin && user.role !== "associate" && user.role !== "customer");

        let isPermitted = false;

        if (allowedRole === "admin") {
          // Strictly primary system admin only! Office users are blocked from /admin
          isPermitted = isSystemAdmin;
        } else if (allowedRole === "office_user") {
          // Office users and system admin can view office workspace
          isPermitted = isOfficeUser || isSystemAdmin;
        } else if (allowedRole === "associate") {
          isPermitted = user.role === "associate";
        } else if (allowedRole === "customer") {
          isPermitted = user.role === "customer";
        }

        if (!isPermitted) {
          if (isMounted) {
            setRedirectPath(getDestinationDashboard(user));
            setStatus("forbidden");
          }
          return;
        }

        if (isMounted) setStatus("authorized");
      } catch (error) {
        localStorage.removeItem("token");
        localStorage.removeItem("currentUser");
        if (isMounted) setStatus("unauthorized");
      }
    };

    verifyUser();

    return () => {
      isMounted = false;
    };
  }, [allowedRole]);

  if (status === "checking") {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: "sans-serif",
          fontSize: "14px",
          color: "#475569",
        }}
      >
        Verifying authorization...
      </div>
    );
  }

  if (status === "unauthorized") {
    return <Navigate to="/login" replace />;
  }

  if (status === "forbidden") {
    return <Navigate to={redirectPath || "/login"} replace />;
  }

  return <Outlet />;
}
