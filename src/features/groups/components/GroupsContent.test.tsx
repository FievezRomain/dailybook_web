import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import GroupsContent from './GroupsContent';
import { PremiumDialogProvider } from '@/shared/components/feedback/PremiumGate';

const mocks = vi.hoisted(() => ({
  currentUser: vi.fn(),
  groups: vi.fn(),
  invitations: vi.fn(),
  detail: vi.fn(),
  respondInvitation: vi.fn(),
}));

vi.mock('@/features/user/hooks/use-current-user', () => ({ useCurrentUser: mocks.currentUser }));
vi.mock('../hooks/use-groups', () => ({
  useGroupsQuery: mocks.groups,
  useGroupInvitationsQuery: mocks.invitations,
}));
vi.mock('./GroupDetail', () => ({ GroupDetail: ({ group, onEdit }: { group: { name: string }; onEdit: () => void }) => {
  mocks.detail(group);
  return <div>Détail {group.name}<button onClick={onEdit}>Modifier le groupe</button></div>;
} }));

const group = {
  id: 7, name: 'Écurie Vasco', active: true, informations: null, nb_members: 1, nb_animaux: 0,
  data: {
    animals: [{ type: 'pending' as const, items: [] }, { type: 'accepted' as const, items: [] }],
    members: [{ type: 'pending' as const, items: [] }, { type: 'accepted' as const, items: [{ user_id: 2, email: 'free@example.com', prenom: null, role: 'member' as const }] }],
  },
};

describe('GroupsContent', () => {
  beforeEach(() => {
    mocks.currentUser.mockReturnValue({ user: { id: 2, email: 'free@example.com' }, isPremium: false, isLoading: false });
    mocks.groups.mockReturnValue({ groups: [group], isLoading: false, isError: false, isMutating: false, createGroup: vi.fn(), updateGroup: vi.fn(), deleteGroup: vi.fn(), refetch: vi.fn() });
    mocks.respondInvitation.mockReset().mockResolvedValue(group);
    mocks.invitations.mockReturnValue({ invitations: [{ id: 4, group_id: 7, email: 'free@example.com', proposed_by: 1, status: 'pending', group_name: 'Écurie Vasco', proposed_by_name: 'Maya' }], isLoading: false, isError: false, isMutating: false, respondInvitation: mocks.respondInvitation, refetch: vi.fn() });
  });

  it('laisse un membre Gratuit consulter un groupe actif et accepter une invitation', async () => {
    render(<PremiumDialogProvider><GroupsContent /></PremiumDialogProvider>);
    expect(screen.getByText('Détail Écurie Vasco')).toBeInTheDocument();
    expect(screen.getByText('0 animaux')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Accepter' }));
    await waitFor(() => expect(mocks.respondInvitation).toHaveBeenCalledWith(4, { status: 'accepted' }));
  });

  it('ne duplique pas la création globale dans l’en-tête', () => {
    render(<PremiumDialogProvider><GroupsContent /></PremiumDialogProvider>);
    expect(screen.queryByRole('button', { name: /Créer un groupe/ })).not.toBeInTheDocument();
  });

  it('ouvre directement le formulaire après une création globale Premium', () => {
    mocks.currentUser.mockReturnValue({ user: { id: 2, email: 'premium@example.com' }, isPremium: true, isLoading: false });
    render(<PremiumDialogProvider><GroupsContent startCreating /></PremiumDialogProvider>);
    expect(screen.getByRole('dialog')).toHaveTextContent('Créer un groupe');
  });

  it('crée un groupe Premium avec les valeurs normalisées et sélectionne le résultat', async () => {
    const createGroup = vi.fn().mockResolvedValue({ ...group, id: 8, name: 'Balades' });
    mocks.currentUser.mockReturnValue({ user: { id: 2, email: 'free@example.com' }, isPremium: true });
    mocks.groups.mockReturnValue({ groups: [group, { ...group, id: 8, name: 'Balades' }], createGroup });
    render(<PremiumDialogProvider><GroupsContent startCreating /></PremiumDialogProvider>);

    const dialog = within(screen.getByRole('dialog'));
    expect(dialog.getByRole('button', { name: 'Créer le groupe' })).toBeDisabled();
    fireEvent.change(dialog.getByLabelText('Nom'), { target: { value: '  Balades  ' } });
    fireEvent.change(dialog.getByLabelText('Informations'), { target: { value: '  Sorties du samedi  ' } });
    fireEvent.click(dialog.getByRole('button', { name: 'Créer le groupe' }));

    await waitFor(() => expect(createGroup).toHaveBeenCalledWith({ name: 'Balades', informations: 'Sorties du samedi' }));
    expect(await screen.findByText('Détail Balades')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('enregistre une modification puis demande confirmation avant la suppression par un gestionnaire Premium', async () => {
    const updateGroup = vi.fn().mockResolvedValue(group);
    const deleteGroup = vi.fn().mockResolvedValue(undefined);
    const managerGroup = { ...group, data: { ...group.data, members: [{ type: 'accepted', items: [{ user_id: 2, email: 'free@example.com', role: 'manager' }] }] } };
    mocks.currentUser.mockReturnValue({ user: { id: 2, email: 'free@example.com' }, isPremium: true });
    mocks.groups.mockReturnValue({ groups: [managerGroup], updateGroup, deleteGroup });
    render(<PremiumDialogProvider><GroupsContent /></PremiumDialogProvider>);

    fireEvent.click(screen.getByRole('button', { name: 'Modifier le groupe' }));
    const edit = within(screen.getByRole('dialog'));
    fireEvent.change(edit.getByLabelText('Nom'), { target: { value: 'Les cavaliers' } });
    fireEvent.click(edit.getByRole('button', { name: 'Enregistrer les modifications' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(updateGroup).toHaveBeenCalledWith(7, { name: 'Les cavaliers', informations: null });

    fireEvent.click(screen.getByRole('button', { name: /Supprimer le groupe/ }));
    expect(deleteGroup).not.toHaveBeenCalled();
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Supprimer' }));
    await waitFor(() => expect(deleteGroup).toHaveBeenCalledWith(7));
  });

  it('refuse une invitation uniquement après confirmation', async () => {
    mocks.respondInvitation.mockResolvedValue(undefined);
    render(<PremiumDialogProvider><GroupsContent /></PremiumDialogProvider>);
    fireEvent.click(screen.getByRole('button', { name: 'Refuser' }));
    expect(mocks.respondInvitation).not.toHaveBeenCalled();
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Refuser' }));
    await waitFor(() => expect(mocks.respondInvitation).toHaveBeenCalledWith(4, { status: 'declined' }));
  });
});
