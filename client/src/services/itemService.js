import api from './api';

export async function fetchItems(params = {}, signal) {
  const response = await api.get('/items', { params, signal });
  return response.data;
}

export async function fetchMyItems(params = {}, signal) {
  const response = await api.get('/items/my-items', { params, signal });
  return response.data;
}

export async function fetchItemById(id, signal) {
  const response = await api.get(`/items/${id}`, { signal });
  return response.data;
}

export async function fetchItemMatches(id, signal) {
  const response = await api.get(`/items/${id}/matches`, { signal });
  return response.data;
}

export async function createItem(payload) {
  const response = await api.post('/items', payload);
  return response.data;
}

export async function updateItem(id, payload) {
  const response = await api.patch(`/items/${id}`, payload);
  return response.data;
}

export async function deleteItem(id) {
  const response = await api.delete(`/items/${id}`);
  return response.data;
}
