import type { ComplianceItem } from '../shared';
import { api } from './api';

export interface ComplianceItemPayload {
  vendorId: string;
  projectId?: string;
  type: string;
  name: string;
  issueDate: string;
  expiryDate: string;
  status: string;
  remark?: string;
}

export interface ComplianceItemQueryParams {
  vendorId?: string;
  projectId?: string;
  status?: string;
  type?: string;
  keyword?: string;
}

export function fetchComplianceItems(params?: ComplianceItemQueryParams) {
  const query = new URLSearchParams();
  if (params?.vendorId) query.set('vendorId', params.vendorId);
  if (params?.projectId) query.set('projectId', params.projectId);
  if (params?.status) query.set('status', params.status);
  if (params?.type) query.set('type', params.type);
  if (params?.keyword) query.set('keyword', params.keyword);
  const queryString = query.toString();
  return api.get<ComplianceItem[]>(`/api/compliance-items${queryString ? `?${queryString}` : ''}`);
}

export function fetchComplianceItem(id: string) {
  return api.get<ComplianceItem>(`/api/compliance-items/${id}`);
}

export function createComplianceItem(payload: ComplianceItemPayload) {
  return api.post<ComplianceItem>('/api/compliance-items', payload);
}

export function updateComplianceItem(id: string, payload: ComplianceItemPayload) {
  return api.put<ComplianceItem>(`/api/compliance-items/${id}`, payload);
}
