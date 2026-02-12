
export enum AppState {
  SPLASH = 'SPLASH',
  LOGIN = 'LOGIN',
  DASHBOARD = 'DASHBOARD',
  SCAN = 'SCAN',
  RESULT = 'RESULT',
  REUSE_IDEAS = 'REUSE_IDEAS',
  HISTORY = 'HISTORY',
  ANALYZING = 'ANALYZING',
  COMMUNITY = 'COMMUNITY',
  CREATIVE_MODE = 'CREATIVE_MODE'
}

export type Language = 'en' | 'ta';

export interface HistoryItem {
  id: string;
  product: string;
  idea: string;
  reusable: boolean;
  date: string;
}

export type ReuseType = 'reusable_creative' | 'reusable_utility' | 'recyclable_only' | 'non_reusable';

export interface ScanResponse {
  objectIdentified: string;
  material: string;
  biodegradable: boolean;
  decompositionYears: number;
  impact: string;
  reuseType: ReuseType;
  reason: string;
}

export interface CommunityPost {
  id: string;
  user: string;
  title: string;
  likes: number;
  category: string;
  imageUrl?: string;
}

export interface CreativeProject {
  id: string;
  title: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  type: string;
}

export interface InstructionStep {
  stepNumber: number;
  text: string;
}
