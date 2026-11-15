'use client';

import * as React from 'react';
import Link from 'next/link';
import { Badge } from '@/shared/components/ui/badge';
import { Button } from '@/shared/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/components/ui/card';
import { Icon, type IconName } from '@/shared/components/ui/icons';
import { Progress } from '@/shared/components/ui/progress';
import { Skeleton } from '@/shared/components/ui/skeleton';
import { SystemState } from '@/shared/components/ui/system-state';
import { PageHeader, PageShell } from '@/shared/components/layout/PageShell';
import { cn } from '@/lib/utils';
import { useRewardHistoryQuery, useRewardSummaryQuery } from '../hooks/use-rewards';
import { getRewardProgress } from '../reward-progress';
import type { RewardAction, RewardBoostPeriod, RewardLevelKey } from '../types/reward';
import { VascorMark } from './VascorMark';

type RewardSection = 'challenges' | 'grades' | 'activity' | 'shop';

const gradeLabels: Record<RewardLevelKey, string> = {
  companion: 'Compagnon',
  attentive: 'Attentionné',
  protector: 'Protecteur',
  guardian: 'Gardien',
};

const periodLabels: Record<RewardBoostPeriod, string> = {
  daily: 'Défi du jour',
  weekly: 'Défi de la semaine',
  monthly: 'Défi du mois',
};

const actionDetails: Record<RewardAction, { label: string; description: string; icon: IconName }> = {
  daily_check_in: { label: "Ouvrir Vasco aujourd'hui", description: "Une seule fois dans la journée.", icon: 'home' },
  animal_profile_completed: { label: "Compléter le profil d'un animal", description: 'Nom, espèce, sexe et date de naissance renseignés.', icon: 'animals' },
  event_created: { label: 'Créer un événement', description: 'Planifier un soin, un rendez-vous ou une activité.', icon: 'event' },
  event_completed: { label: 'Terminer un événement', description: "Marquer un événement passé comme terminé.", icon: 'circleCheck' },
  care_follow_up: { label: 'Documenter un suivi de soin', description: 'Ajouter une note, un commentaire ou un traitement à un soin terminé.', icon: 'medical' },
  measurement_recorded: { label: 'Ajouter une mesure', description: 'Enregistrer un poids ou une taille valide.', icon: 'weight' },
  body_picture_added: { label: "Ajouter une photo d'évolution", description: "Suivre visuellement l'évolution physique d'un animal.", icon: 'animals' },
  objective_step_completed: { label: "Terminer une étape d'objectif", description: "Valider une étape encore inachevée.", icon: 'objective' },
  objective_completed: { label: 'Terminer un objectif', description: "Valider la dernière étape d'un objectif.", icon: 'trophy' },
};

const sections: Array<{ key: RewardSection; label: string }> = [
  { key: 'challenges', label: 'Défis' },
  { key: 'grades', label: 'Grades' },
  { key: 'activity', label: 'Activité' },
  { key: 'shop', label: 'Boutique' },
];

function formatExpiry(value: string, period: RewardBoostPeriod) {
  const date = new Date(value);
  return new Intl.DateTimeFormat('fr-FR', period === 'daily'
    ? { hour: '2-digit', minute: '2-digit' }
    : { day: 'numeric', month: 'short' }).format(date);
}

function formatTransactionDate(value: string) {
  return new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
  }).format(new Date(value));
}

function ChallengesSection({ summary }: { summary: NonNullable<ReturnType<typeof useRewardSummaryQuery>['data']> }) {
  return (
    <div className="space-y-section">
      <section aria-labelledby="boosts-title" className="space-y-surface">
        <div>
          <h2 id="boosts-title" className="text-xl font-bold">Les défis boostés</h2>
          <p className="mt-1 text-sm text-muted-foreground">Une action mise en avant par période, en plus de son gain habituel.</p>
        </div>
        <div className="grid gap-surface lg:grid-cols-3">
          {summary.boosts.map((boost) => {
            const action = actionDetails[boost.action];
            const locked = boost.status === 'locked';
            const completed = boost.status === 'completed';
            return (
              <Card key={boost.period} className={cn('relative overflow-hidden', locked && 'border-dashed')}>
                <CardHeader>
                  <div className="flex items-start justify-between gap-3">
                    <Badge variant={completed ? 'success' : locked ? 'outline' : 'secondary'}>
                      {completed ? 'Réussi' : locked ? 'Premium' : periodLabels[boost.period]}
                    </Badge>
                    <span className="text-sm font-bold tabular-nums text-primary">+{boost.base_amount + boost.bonus_amount}</span>
                  </div>
                  <CardTitle className="flex items-center gap-2 pt-2 text-base">
                    <Icon name={action.icon} className="size-5 text-primary" />
                    {action.label}
                  </CardTitle>
                  <CardDescription>{action.description}</CardDescription>
                </CardHeader>
                <CardContent className="flex items-end justify-between gap-3 border-t pt-3 text-xs text-muted-foreground">
                  <span>{boost.base_amount} habituels + {boost.bonus_amount} bonus</span>
                  <span>Jusqu’au {formatExpiry(boost.expires_at, boost.period)}</span>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="actions-title" className="space-y-surface">
        <div>
          <h2 id="actions-title" className="text-xl font-bold">Encore disponibles</h2>
          <p className="mt-1 text-sm text-muted-foreground">Les possibilités sont calculées par Vasco selon l’état réel de votre compte.</p>
        </div>
        <Card className="gap-0 p-0">
          <ul className="divide-y">
            {summary.opportunities.map((opportunity) => {
              const action = actionDetails[opportunity.action];
              return (
                <li key={opportunity.action} className="flex items-center gap-3 p-4 sm:p-5">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
                    <Icon name={action.icon} className="size-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{action.label}</p>
                    <p className="text-sm text-muted-foreground">{action.description}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-bold tabular-nums text-primary">+{opportunity.amount}</p>
                    <p className="text-xs text-muted-foreground">{opportunity.remaining} restante{opportunity.remaining > 1 ? 's' : ''}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      </section>

      <Card className="border-primary/25 bg-primary/5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle>Bonus Premium +{summary.premium_bonus_percent} %</CardTitle>
          <CardDescription className="mt-1">
            {summary.is_premium
              ? 'Votre bonus est appliqué automatiquement à chaque gain.'
              : "Chaque action rapporte davantage avec Premium, y compris lorsqu'elle profite déjà d'un boost."}
          </CardDescription>
        </div>
        {summary.is_premium ? <Badge variant="success">Bonus actif</Badge> : (
          <Button asChild variant="outline">
            <Link href="https://www.vascoandco.fr/produit/vasco-premium/" target="_blank" rel="noreferrer">Découvrir Premium</Link>
          </Button>
        )}
      </Card>
    </div>
  );
}

function GradesSection({ summary }: { summary: NonNullable<ReturnType<typeof useRewardSummaryQuery>['data']> }) {
  const currentIndex = summary.levels.findIndex((level) => level.key === summary.level.key);
  return (
    <section aria-labelledby="grades-title" className="space-y-surface">
      <div>
        <h2 id="grades-title" className="text-xl font-bold">Votre parcours</h2>
        <p className="mt-1 text-sm text-muted-foreground">Les grades reflètent tout ce que vous avez gagné, même après de futures dépenses.</p>
      </div>
      <div className="grid gap-surface sm:grid-cols-2 xl:grid-cols-4">
        {summary.levels.map((level, index) => {
          const reached = index <= currentIndex;
          const current = index === currentIndex;
          return (
            <Card key={level.key} className={cn(current && 'border-primary shadow-surface')}>
              <div className="flex items-center justify-between gap-3">
                <span className={cn('grid size-10 place-items-center rounded-full', reached ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground')}>
                  <Icon name={reached ? 'circleCheck' : 'trophy'} className="size-5" />
                </span>
                {current ? <Badge>Grade actuel</Badge> : reached ? <Badge variant="success">Atteint</Badge> : <Badge variant="outline">À venir</Badge>}
              </div>
              <div>
                <CardTitle>{gradeLabels[level.key]}</CardTitle>
                <CardDescription className="mt-1">À partir de {level.minimum.toLocaleString('fr-FR')} Vascor gagnés</CardDescription>
              </div>
            </Card>
          );
        })}
      </div>
    </section>
  );
}

function ActivitySection() {
  const history = useRewardHistoryQuery(true);
  if (history.isPending) return <div className="space-y-3">{[0, 1, 2].map((item) => <Skeleton key={item} className="h-20 w-full rounded-surface" />)}</div>;
  if (history.isError) return <SystemState state="error" primaryAction={{ label: 'Réessayer', onClick: () => void history.refetch() }} />;
  if (!history.data?.length) return <SystemState state="empty" title="Aucun gain pour le moment" description="Vos prochains gains Vascor apparaîtront ici." />;
  return (
    <Card className="gap-0 p-0">
      <ul className="divide-y">
        {history.data.map((transaction) => {
          const action = actionDetails[transaction.action];
          return (
            <li key={transaction.transaction_id} className="flex items-center gap-3 p-4 sm:p-5">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground"><Icon name={action.icon} className="size-5" /></span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{action.label}</p>
                <p className="text-xs text-muted-foreground">{formatTransactionDate(transaction.created_at)}</p>
              </div>
              <span className="font-bold tabular-nums text-success">+{transaction.amount}</span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

function ShopSection({ balance }: { balance: number }) {
  return (
    <Card className="items-center py-9 text-center">
      <span className="grid size-14 place-items-center rounded-full bg-primary/10 text-primary"><Icon name="sparkles" className="size-6" /></span>
      <div className="max-w-xl">
        <CardTitle className="text-xl">La boutique se prépare</CardTitle>
        <CardDescription className="mt-2">Continuez à prendre soin de vos animaux et conservez vos {balance.toLocaleString('fr-FR')} Vascor. Aucune dépense n’est possible tant que les récompenses n’ont pas été validées.</CardDescription>
      </div>
      <Badge variant="outline">Bientôt disponible</Badge>
    </Card>
  );
}

export function RewardsContent() {
  const summary = useRewardSummaryQuery();
  const [section, setSection] = React.useState<RewardSection>('challenges');

  if (summary.isPending) {
    return <PageShell><Skeleton className="h-64 w-full rounded-surface" /><Skeleton className="h-12 w-full rounded-control" /><Skeleton className="h-80 w-full rounded-surface" /></PageShell>;
  }
  if (summary.isError || !summary.data) {
    return <PageShell><SystemState density="page" state="error" title="Impossible de charger vos Vascor" primaryAction={{ label: 'Réessayer', onClick: () => void summary.refetch() }} /></PageShell>;
  }

  const progress = getRewardProgress(summary.data.lifetime_earned, summary.data.level);
  const progressPercent = Math.round(progress.progress * 100);
  return (
    <PageShell>
      <PageHeader>
        <div>
          <p className="text-sm font-semibold text-primary">Prendre soin, progresser, être récompensé</p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Votre espace Vascor</h2>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">Les Vascor valorisent les actions utiles au suivi de vos animaux. Les montants et l’éligibilité sont toujours vérifiés par Vasco.</p>
        </div>
      </PageHeader>

      <Card className="overflow-hidden border-primary/25 p-0">
        <div className="grid items-center gap-6 p-5 sm:grid-cols-[auto_1fr] sm:p-7">
          <div className="mx-auto sm:mx-0"><VascorMark progress={progress.progress} size="hero" /></div>
          <div className="min-w-0 text-center sm:text-left">
            <p className="text-sm font-semibold text-muted-foreground">Votre solde</p>
            <p className="mt-1 text-4xl font-black tracking-tight tabular-nums sm:text-5xl">{summary.data.balance.toLocaleString('fr-FR')} <span className="text-xl font-bold text-muted-foreground sm:text-2xl">Vascor</span></p>
            <div className="mt-5 max-w-2xl space-y-2">
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="font-semibold">{gradeLabels[summary.data.level.key]}</span>
                <span className="text-muted-foreground">{progress.nextLevelKey ? `${progress.remaining.toLocaleString('fr-FR')} avant ${gradeLabels[progress.nextLevelKey]}` : 'Grade maximal atteint'}</span>
              </div>
              <Progress value={progressPercent} aria-label={`Progression du grade ${gradeLabels[summary.data.level.key]}`} aria-valuetext={`${progressPercent} %`} />
              <p className="text-xs text-muted-foreground">{summary.data.lifetime_earned.toLocaleString('fr-FR')} Vascor gagnés depuis le début</p>
            </div>
          </div>
        </div>
      </Card>

      <nav aria-label="Sections Vascor" className="grid grid-cols-2 gap-2 rounded-surface border bg-card p-2 sm:grid-cols-4">
        {sections.map((item) => (
          <button key={item.key} type="button" aria-current={section === item.key ? 'page' : undefined} onClick={() => setSection(item.key)} className={cn('min-h-11 rounded-control px-3 text-sm font-semibold outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50', section === item.key ? 'bg-primary text-primary-foreground shadow-xs' : 'text-muted-foreground hover:bg-muted hover:text-foreground')}>
            {item.label}
          </button>
        ))}
      </nav>

      {section === 'challenges' ? <ChallengesSection summary={summary.data} /> : null}
      {section === 'grades' ? <GradesSection summary={summary.data} /> : null}
      {section === 'activity' ? <ActivitySection /> : null}
      {section === 'shop' ? <ShopSection balance={summary.data.balance} /> : null}
    </PageShell>
  );
}
