import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import api from "../../../../services/api";
import { getReportById } from "./reportDefinitions";
import ReportShell from "./components/ReportShell";
import ClubIncomePerformance from "./ClubIncomePerformance";

export default function ReportsPage() {
  const { reportId } = useParams();
  const [meta, setMeta] = useState({});

  useEffect(() => {
    api
      .get("/reports/meta")
      .then((res) => {
        if (res.data?.success) {
          setMeta(res.data);
        }
      })
      .catch(() => {});
  }, []);

  const selectedReport = getReportById(reportId || "payout-report");

  return (
    <div className="p-4 sm:p-6 bg-slate-50 min-h-full">
      {selectedReport?.id === "club-income-statement" ? (
        <ClubIncomePerformance report={selectedReport} meta={meta} />
      ) : (
        <ReportShell report={selectedReport} meta={meta} />
      )}
    </div>
  );
}
