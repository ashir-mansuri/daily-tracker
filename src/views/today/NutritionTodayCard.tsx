import { useMemo } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Plus, Utensils } from 'lucide-react';
import { dailyTargets } from '../../lib/body';
import { suggestions, totals } from '../../lib/nutrition';
import { spring } from '../../motion/tokens';
import { useStore } from '../../state/store';
import type { ISODate, TabId } from '../../types';
import { useToast } from '../../components/motion/Toast';
import { Button, Card } from '../../components/ui/primitives';
import { Target } from '../wellness/NutritionCard';

/**
 * Calories and protein on Today. Foods you've logged before (and planned
 * dishes with known macros) add in one tap, with Undo; anything new goes
 * through the full form in Body.
 */
export function NutritionTodayCard({ date, goTo }: { date: ISODate; goTo: (t: TabId) => void }) {
  const { data, actions } = useStore();
  const toast = useToast();
  const t = totals(data.nutritionEntries[date]);
  const targets = dailyTargets(data.bodyProfile);
  const quick = useMemo(() => suggestions(data, date, 6).filter((s) => s.macros).slice(0, 3), [data, date]);

  return (
    <Card title="Nutrition" icon={Utensils}>
      <div className="space-y-3">
        <Target compact label="Calories" unit="kcal" eaten={t.kcal} target={targets.kcal} fill="bg-sand-500" />
        <Target compact label="Protein" unit="g" eaten={t.protein} target={targets.protein} fill="bg-sage-500" />
      </div>
      {quick.length > 0 && (
        <div className="mt-3">
          <p className="mb-1.5 text-xs text-muted">Quick add</p>
          <ul className="space-y-1.5">
            <AnimatePresence initial={false}>
              {quick.map((s) => (
                <motion.li key={s.name} layout="position" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.1 } }} transition={spring.standard}>
                  <button
                    type="button"
                    onClick={() => {
                      const m = s.macros!;
                      const id = actions.addFood(date, { name: s.name, slot: s.slot, kcal: m.kcal, protein: m.protein, carbs: m.carbs, fat: m.fat, fiber: m.fiber });
                      toast({ message: `Added ${s.name}`, action: { label: 'Undo', onClick: () => actions.removeFood(date, id) } });
                    }}
                    className="press flex w-full items-center gap-2.5 rounded-xl border border-line px-3 py-2 text-left hover:bg-subtle/60"
                  >
                    <Plus className="size-3.5 shrink-0 text-muted" aria-hidden />
                    <span className="min-w-0 flex-1 truncate text-[13px] font-medium">{s.name}</span>
                    <span className="tnum shrink-0 text-xs text-muted">
                      {Math.round(s.macros!.kcal)} kcal · {Math.round(s.macros!.protein)} g
                    </span>
                  </button>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </div>
      )}
      <Button size="sm" className="mt-3 w-full" onClick={() => goTo('body')}>
        Open food log <ArrowRight className="size-3.5" aria-hidden />
      </Button>
    </Card>
  );
}
