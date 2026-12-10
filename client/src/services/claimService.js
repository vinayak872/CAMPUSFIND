import api from './api';

export async function submitClaim(payload) {
  const response = await api.post('/claims', payload);
  return response.data;
}

export async function fetchMyClaims(params = {}, signal) {
  const response = await api.get('/claims/my-claims', { params, signal });
  return response.data;
}

export async function fetchReceivedClaims(params = {}, signal) {
  const response = await api.get('/claims/received', { params, signal });
  return response.data;
}

export async function updateClaimStatus(id, status) {
  const response = await api.patch(`/claims/${id}/status`, { status });
  return response.data;
}
