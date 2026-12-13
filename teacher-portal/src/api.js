import axios from "axios";
export const TOKEN_KEY = "teacherToken";
const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || "/api" });
api.interceptors.request.use(c => { const t = localStorage.getItem(TOKEN_KEY); if (t) c.headers.Authorization = `Bearer ${t}`; return c; });
api.interceptors.response.use(r => {
  if (typeof r.data === "string") return Promise.reject(new Error("Server is starting up. Please try again in a moment."));
  return r;
}, e => {
  if (e.response?.status === 401 && !e.config.url.includes("/login") && !e.config.url.includes("change-password")) { localStorage.removeItem(TOKEN_KEY); location.reload(); }
  return Promise.reject(e);
});
export const errMsg = e => e.response?.data?.message || (e.code === "ERR_NETWORK" ? "Cannot reach the server. Is the backend running?" : e.message);
export default api;
