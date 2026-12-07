import type { ComponentChildren } from 'preact';
import { SEEDS } from '../seeds/seeds';
import type { PlanSeed } from '../seeds/types';
import type { Go } from './screens';
import { useStore } from './useStore';

function planDays(plan: PlanSeed): string[] {
  return [...plan.days].sort((a, b) => a.dayIndex - b.dayIndex).map((d) => {
    const name = plan.sessionTemplates.find((t) => t.slug === d.sessionTemplateSlug)?.name ?? '';
    return d.weekdayLabel ? `${d.weekdayLabel} · ${name}` : name;
  });
}

/** Every plan with its days; a tap makes it the active plan. Weeks of other plans stay under WEEKS. */
export function PlanPicker({ onPicked }: { onPicked: () => void }) {
  const { doc, update } = useStore();
  return (
    <ul class="plans" data-testid="plan-picker">
      {SEEDS.plans.map((plan) => {
        const active = plan.slug === doc.activePlan;
        return (
          <li key={plan.slug}>
            <button
              type="button" class={`plan${active ? ' plan-active' : ''}`} data-testid={`plan-${plan.slug}`} aria-pressed={active}
              onClick={() => { update((d) => ({ ...d, activePlan: plan.slug })); onPicked(); }}
            >
              <span class="plan-head">
                <span class="plan-name">{plan.name}</span>
                <span class="label muted">{active ? 'Active' : `${plan.days.length} days`}</span>
              </span>
              {plan.description && <span class="plan-desc">{plan.description}</span>}
              <span class="plan-days">{planDays(plan).map((line) => <span key={line}>{line}</span>)}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function PlansScreen({ go, notices }: { go: Go; notices: ComponentChildren }) {
  return (
    <>
      <header class="bar">
        <button type="button" class="btn btn-ghost" data-testid="back" onClick={() => go({ screen: 'home' })}>‹ Home</button>
        <h1 class="label">Plans</h1>
      </header>
      {notices}
      <PlanPicker onPicked={() => go({ screen: 'home' })} />
    </>
  );
}
