import axios from 'axios';
const configuredApiUrl = import.meta.env.VITE_API_URL as string | undefined;
const apiUrl =
  configuredApiUrl ||
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
    ? 'http://127.0.0.1:8001/api'
    : '/api');
const api=axios.create({baseURL:apiUrl});
api.interceptors.request.use(c=>{const t=localStorage.getItem('coe_token');if(t)c.headers.Authorization=`Bearer ${t}`;return c;});
export default api;
