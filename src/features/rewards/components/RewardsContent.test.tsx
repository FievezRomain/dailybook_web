import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RewardsContent } from './RewardsContent';

const mocks = vi.hoisted(() => ({ summary: vi.fn(), history: vi.fn() }));
vi.mock('../hooks/use-rewards', () => ({
  useRewardSummaryQuery: mocks.summary,
  useRewardHistoryQuery: mocks.history,
}));

const summary = {
  balance: 825,
  lifetime_earned: 825,
  level: { key: 'attentive', minimum: 500, next_key: 'protector', next_minimum: 1500 },
  levels: [
    { key: 'companion', minimum: 0 },
    { key: 'attentive', minimum: 500 },
    { key: 'protector', minimum: 1500 },
    { key: 'guardian', minimum: 3500 },
  ],
  opportunities: [{ action: 'event_created', amount: 5, remaining: 2, status: 'available' }],
  boosts: [{ period: 'monthly', action: 'body_picture_added', base_amount: 12, bonus_amount: 15, premium_only: true, status: 'locked', expires_at: '2026-10-31T23:59:59+01:00' }],
  is_premium: false,
  premium_bonus_percent: 10,
};

describe('RewardsContent', () => {
  beforeEach(() => {
    mocks.summary.mockReturnValue({ data: summary, isPending: false, isError: false, refetch: vi.fn() });
    mocks.history.mockReturnValue({ data: [], isPending: false, isError: false, refetch: vi.fn() });
  });

  it('présente le solde, le grade et les actions réellement disponibles', () => {
    render(<RewardsContent />);
    expect(screen.getByText('825')).toBeInTheDocument();
    expect(screen.getByText('Attentionné')).toBeInTheDocument();
    expect(screen.getAllByText('Créer un événement').length).toBeGreaterThan(0);
    expect(screen.getByText('Bonus Premium +10 %')).toBeInTheDocument();
  });

  it('permet de consulter les grades, l’activité et la boutique sans fausse récompense', () => {
    render(<RewardsContent />);
    fireEvent.click(screen.getByRole('button', { name: 'Grades' }));
    expect(screen.getByText('Votre parcours')).toBeInTheDocument();
    expect(screen.getByText('Protecteur')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Activité' }));
    expect(screen.getByText('Aucun gain pour le moment')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Boutique' }));
    expect(screen.getByText('La boutique se prépare')).toBeInTheDocument();
    expect(screen.getByText('Bientôt disponible')).toBeInTheDocument();
  });
});
