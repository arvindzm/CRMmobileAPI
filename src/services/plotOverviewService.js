import api from "./api";

export const plotOverviewService = {
  getOverview: async (params = {}) => {
    const response = await api.get("/plot-overview", { params });
    return response.data;
  },

  getPlotDetails: async (plotId) => {
    const response = await api.get(
      `/plot-overview/plots/${encodeURIComponent(plotId)}`
    );
    return response.data;
  },
};

export default plotOverviewService;
