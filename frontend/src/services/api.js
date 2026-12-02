import axios from "axios";

// ========================================
// PDF API
// ========================================

const api = axios.create({
  baseURL: "http://localhost:5000/api/pdf",
});

// ========================================
// CONVERSATION API
// ========================================

const conversationApi = axios.create({
  baseURL: "http://localhost:5000/api/conversations",
});

// ========================================
// PDF UPLOAD
// ========================================

export const uploadPDF = async (file) => {
  const formData = new FormData();
  formData.append("pdf", file);

  const response = await api.post("/upload", formData);
  return response.data;
};

// ========================================
// AI CHAT
// ========================================

export const sendMessage = async (question) => {
  const response = await api.post("/chat", { question });
  return response.data;
};

// ========================================
// VECTOR STATISTICS
// ========================================

export const getVectorStats = async () => {
  const response = await api.get("/stats");
  return response.data;
};

// ========================================
// GET ALL VECTORS
// ========================================

export const getVectors = async () => {
  const response = await api.get("/vectors");
  return response.data;
};

// ========================================
// DELETE PDF DOCUMENT
// ========================================

export const deleteDocument = async (filename) => {
  const response = await api.delete(
    `/documents/${encodeURIComponent(filename)}`,
  );

  return response.data;
};

// ========================================
// SEMANTIC SEARCH
// ========================================

export const searchDocuments = async (question) => {
  const response = await api.post("/search", { question });
  return response.data;
};

// ========================================
// CREATE NEW CONVERSATION
// ========================================

export const createConversation = async (title = "New Chat") => {
  const response = await conversationApi.post("/", { title });

  return response.data;
};

// ========================================
// GET ALL CONVERSATIONS
// ========================================

export const getConversations = async () => {
  const response = await conversationApi.get("/");

  return response.data;
};

// ========================================
// GET SINGLE CONVERSATION
// ========================================

export const getConversation = async (id) => {
  const response = await conversationApi.get(`/${id}`);

  return response.data;
};

// ========================================
// SAVE MESSAGE
// ========================================

export const saveMessage = async (id, message) => {
  const response = await conversationApi.post(`/${id}/messages`, message);

  return response.data;
};

// ========================================
// DELETE CONVERSATION
// ========================================

export const deleteConversation = async (id) => {
  const response = await conversationApi.delete(`/${id}`);

  return response.data;
};

// ========================================
// DEFAULT EXPORT
// ========================================

export default api;
