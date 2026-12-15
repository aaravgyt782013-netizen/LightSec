// Shared, client-safe types for the simulator UI (no server-only imports).

export interface ScenarioSummary {
  id: string;
  name: string;
  emoji: string;
  summary: string;
  expectedRisk: 'low' | 'medium' | 'high' | 'critical';
  platform: string;
  events: number;
  steps: string[];
  delayLabel: string;
}
