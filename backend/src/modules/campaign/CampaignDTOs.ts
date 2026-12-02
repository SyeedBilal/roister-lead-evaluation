import { CampaignStatus, ProcessingStage, ProcessingStatus } from '@prisma/client';

export interface CreateCampaignDTO {
  name: string;
  description?: string | null;
  organizationId?: string | null;
}

export interface UpdateCampaignDTO {
  name?: string;
  description?: string | null;
  status?: CampaignStatus;
}

export interface ListCampaignsQueryDTO {
  page: number;
  pageSize: number;
  status?: CampaignStatus;
  search?: string;
}

export interface CampaignResponseDTO {
  id: string;
  name: string;
  description: string | null;
  organizationId: string | null;
  status: CampaignStatus;
  currentStage: ProcessingStage;
  createdAt: string;
  updatedAt: string;
}

export interface CampaignStatusResponseDTO {
  id: string;
  name: string;
  status: CampaignStatus;
  currentStage: ProcessingStage;
  processing: {
    status: ProcessingStatus;
    currentStage: ProcessingStage;
    isPaused: boolean;
    pausedAtStage: ProcessingStage | null;
    startedAt: string | null;
    completedAt: string | null;
    lastError: string | null;
    updatedAt: string;
  } | null;
  updatedAt: string;
}

export interface PaginationMetaDTO {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

export interface PaginatedResponseDTO<T> {
  items: T[];
  pagination: PaginationMetaDTO;
}
