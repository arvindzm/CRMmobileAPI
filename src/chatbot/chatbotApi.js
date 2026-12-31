// Chatbot API calls. Uses the existing axios instance (same base URL and JWT).
// Only the message text, an optional suggestion id and the conversation id are
// sent; role and identity are decided by the backend.
import api from "../services/api";

const AI_TIMEOUT = 60000;

export const getChatSession = () => api.get("/chatbot/session").then((r) => r.data.data);

export const sendChatMessage = ({ message, suggestionId, conversationId }) =>
  api
    .post(
      "/chatbot/message",
      {
        ...(message ? { message } : {}),
        ...(suggestionId ? { suggestionId } : {}),
        ...(conversationId ? { conversationId } : {}),
      },
      { timeout: AI_TIMEOUT },
    )
    .then((r) => r.data.data);

// Read-only report download: only the report id and the arguments the server
// returned with the report are sent; the server checks both again.
export const exportChatReport = ({ report, args }) =>
  api.post("/chatbot/report-export", { report, args: args || {} }, { timeout: AI_TIMEOUT }).then((r) => r.data.data);

export const clearChatConversation = (id) => api.delete(`/chatbot/conversations/${encodeURIComponent(id)}`);

export const chatErrorMessage = (err) => {
  if (err?.code === "ECONNABORTED") return "The assistant took too long to answer. Please try again.";
  if (!err?.response) return "Could not reach the server. Please check your connection.";
  return err.response.data?.message || "Something went wrong. Please try again.";
};
