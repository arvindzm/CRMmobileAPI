import api from "./api";

export const plotDetailService = {
  listProjects: async () => {
    const response = await api.get("/plot-detail");
    return response.data;
  },

  getByProject: async (projectId) => {
    const response = await api.get(`/plot-detail/${encodeURIComponent(projectId)}`);
    return response.data;
  },

  matchPlotNumber: async (projectId, plotNumber, blockId = "") => {
    const response = await api.get(
      `/plot-detail/${encodeURIComponent(projectId)}/match-plot`,
      { params: { plotNumber, ...(blockId ? { blockId } : {}) } }
    );
    return response.data;
  },

  uploadMapImage: async (projectId, file) => {
    const formData = new FormData();
    formData.append("mapImage", file);
    const response = await api.put(
      `/plot-detail/${encodeURIComponent(projectId)}/map`,
      formData
    );
    return response.data;
  },

  placePin: async (projectId, payload) => {
    const response = await api.post(
      `/plot-detail/${encodeURIComponent(projectId)}/pins`,
      payload
    );
    return response.data;
  },

  movePin: async (projectId, pinType, pinId, coords) => {
    const response = await api.put(
      `/plot-detail/${encodeURIComponent(projectId)}/pins/${encodeURIComponent(pinType)}/${encodeURIComponent(pinId)}`,
      coords
    );
    return response.data;
  },

  deletePin: async (projectId, pinType, pinId) => {
    const response = await api.delete(
      `/plot-detail/${encodeURIComponent(projectId)}/pins/${encodeURIComponent(pinType)}/${encodeURIComponent(pinId)}`
    );
    return response.data;
  },

  getPinDetails: async (projectId, pinType, pinId) => {
    const response = await api.get(
      `/plot-detail/${encodeURIComponent(projectId)}/pins/${encodeURIComponent(pinType)}/${encodeURIComponent(pinId)}/details`
    );
    return response.data;
  },
};

export default plotDetailService;
