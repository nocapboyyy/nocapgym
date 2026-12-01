import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Check, ChevronDown, CircleCheck, ListPlus, Play, Plus, Trash2, X } from 'lucide-react';
import { getUserFacingApiError } from './api';
import { showTelegramBackButton } from './telegram';
import { useModalFocus } from './useModalFocus';
import { ReadStatus, useScreenData } from './screen-data';
import type { Exercise, PlanSummary, PlanList, SessionExercise, SessionSet, WorkoutSession, WorkoutTemplate } from './types';
import { SessionDraft } from './session-draft';
import { getExerciseCountLabel, numberInputValue, parseOptionalNumberInput } from './workout-fields';

export function isSessionExerciseComplete(exercise: Pick<SessionExercise, 'sets'>) {
  return exercise.sets.length > 0 && exercise.sets.every((set) => set.completed);
}

export function getInitialExerciseDisclosureState(count: number) {
  return Array.from({ length: count }, (_, index) => index === 0);
}

export function toggleExerciseDisclosureState(state: boolean[], index: number) {
  return state.map((isExpanded, currentIndex) => (currentIndex === index ? !isExpanded : isExpanded));
}

export function appendExpandedExerciseDisclosureState(state: boolean[]) {
  return [...state, true];
}

export function removeExerciseDisclosureState(state: boolean[], index: number) {
  return state.filter((_, currentIndex) => currentIndex !== index);
}

export function normalizeSessionExercises(exercises: SessionExercise[]) {
  return exercises.map((exercise, order) => ({ ...exercise, order }));
}

export function getSessionExerciseTitle(
  exercise: Pick<SessionExercise, 'exerciseId' | 'exercise'>,
  exercises: Exercise[]
) {
  return exercises.find((item) => item.id === exercise.exerciseId)?.name ?? exercise.exercise?.name ?? 'Упражнение';
}

export async function completeWorkoutRequest(input: {
  session: WorkoutSession;
  post: (path: string, body: unknown) => Promise<WorkoutSession & { updatedTemplate?: WorkoutTemplate }>;
}) {
  return input.post(`/api/sessions/${input.session.id}/complete`, {
    exercises: input.session.exercises
  });
}

export function getSessionCompletionValidationError(session: WorkoutSession) {
  const invalidCompletedSet = session.exercises.some((exercise) =>
    exercise.sets.some(
      (set) => set.completed && (!Number.isInteger(set.actualReps) || (set.actualReps ?? 0) <= 0)
    )
  );
  return invalidCompletedSet ? 'Для каждого завершённого подхода укажите повторы больше нуля.' : null;
}

export function SessionPanel(props: {
  session: WorkoutSession | null;
  exercises: Exercise[];
  templates: PlanSummary[];
  setSession: (session: WorkoutSession | null) => void;
  onComplete: () => Promise<string | undefined> | void;
  onCancel: () => Promise<string | undefined>;
  onStart: (templateId: string) => Promise<void> | void;
  onOpenTemplates: () => void;
  initialPlanPickerOpen?: boolean;
}) {
  const [isPlanPickerOpen, setIsPlanPickerOpen] = useState(props.initialPlanPickerOpen ?? false);
  const [finishStep, setFinishStep] = useState<'finish' | 'cancel' | null>(null);
  const isFinishOpen = finishStep !== null;
  const [pending, setPending] = useState(false);
  const [dialogError, setDialogError] = useState<string>();
  const [expandedExercises, setExpandedExercises] = useState(() =>
    getInitialExerciseDisclosureState(props.session?.exercises.length ?? 0)
  );
  const sessionExerciseCount = props.session?.exercises.length ?? 0;
  const isDialogOpen = isPlanPickerOpen || isFinishOpen;
  const finishBarRef = useRef<HTMLDivElement | null>(null);
  const closeDialog = useCallback(() => {
    if (pending) return;
    setDialogError(undefined);
    setIsPlanPickerOpen(false);
    setFinishStep(finishStep === 'cancel' ? 'finish' : null);
  }, [finishStep, pending]);
  const dialogRef = useModalFocus<HTMLElement>(isDialogOpen, closeDialog, finishStep ?? 'picker');

  useEffect(() => {
    if (!isDialogOpen) return;
    return showTelegramBackButton(closeDialog);
  }, [isDialogOpen, closeDialog]);

  useEffect(() => {
    if (!finishBarRef.current || isDialogOpen) return;
    let frame = 0;
    function revealField() {
      const field = document.activeElement;
      const bar = finishBarRef.current;
      if (!bar || !(field instanceof HTMLInputElement) || !field.closest('.session-set')) return;
      const overlap = field.getBoundingClientRect().bottom + 8 - bar.getBoundingClientRect().top;
      if (overlap > 0) window.scrollBy(0, overlap);
    }
    function scheduleReveal() {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(revealField);
    }
    document.addEventListener('focusin', scheduleReveal);
    window.visualViewport?.addEventListener('resize', scheduleReveal);
    window.addEventListener('resize', scheduleReveal);
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener('focusin', scheduleReveal);
      window.visualViewport?.removeEventListener('resize', scheduleReveal);
      window.removeEventListener('resize', scheduleReveal);
    };
  }, [props.session?.id, isDialogOpen]);

  async function startWorkout(templateId: string) {
    setPending(true);
    setDialogError(undefined);
    try {
      await props.onStart(templateId);
      setIsPlanPickerOpen(false);
    } catch (error) {
      setDialogError(getUserFacingApiError(error, 'Не удалось начать тренировку. Попробуйте ещё раз.'));
    } finally {
      setPending(false);
    }
  }

  async function submitWorkout(action: 'finish' | 'cancel') {
    setPending(true);
    setDialogError(undefined);
    try {
      const error = await (action === 'finish' ? props.onComplete() : props.onCancel());
      if (error) setDialogError(error);
      else setFinishStep(null);
    } finally {
      setPending(false);
    }
  }

  useEffect(() => {
    setExpandedExercises(getInitialExerciseDisclosureState(sessionExerciseCount));
  }, [props.session?.id, sessionExerciseCount]);

  if (!props.session) {
    return (
      <section className="stack gym-flow">
        <section className="panel session-start-panel">
          <h2>Готовы к тренировке?</h2>
          {props.templates.length === 0 && <p className="muted">Планов пока нет.</p>}
        </section>
        <div className="gym-action-bar">
          {props.templates.length > 0 ? (
            <button onClick={(event) => {
              event.currentTarget.focus({ preventScroll: true });
              setIsPlanPickerOpen(true);
            }}>
              <Play size={18} aria-hidden="true" /> Начать тренировку
            </button>
          ) : (
            <button onClick={props.onOpenTemplates}><Plus size={18} aria-hidden="true" /> Создать план</button>
          )}
        </div>

        {isPlanPickerOpen && (
          <div className="modal-backdrop gym-sheet-backdrop" role="presentation">
            <section
              className="plan-dialog session-plan-dialog"
              ref={dialogRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="session-plan-dialog-title"
            >
              <div className="dialog-header">
                <span className="dialog-spacer" aria-hidden="true" />
                <h2 id="session-plan-dialog-title">Выберите план</h2>
                <button className="icon-button" aria-label="Закрыть выбор плана" disabled={pending} onClick={closeDialog}>
                  <X size={18} />
                </button>
              </div>
              <div className="dialog-body session-plan-list">
                {props.templates.map((template) => (
                  <button className="session-plan-card secondary" key={template.id} disabled={pending}
                    aria-label={`Начать тренировку по плану «${template.name}»`}
                    onClick={() => void startWorkout(template.id)}>
                    <span className="session-plan-heading">
                      <span>
                        <strong>{template.name}</strong>
                        <span className="muted">{getExerciseCountLabel(template.exercises.length)}</span>
                      </span>
                      <Play size={18} aria-hidden="true" />
                    </span>
                    <span className="compact-list">
                      {template.exercises.map((item) => (
                        <span key={item.id}>
                          {item.name}
                        </span>
                      ))}
                    </span>
                  </button>
                ))}
              </div>
              <div className="gym-sheet-footer">
                {pending && <p className="muted" role="status">Запускаем тренировку…</p>}
                {dialogError && <p className="form-error" role="alert">{dialogError}</p>}
                <button className="secondary" disabled={pending} onClick={closeDialog}>Отмена</button>
              </div>
            </section>
          </div>
        )}
      </section>
    );
  }

  function updateExercise(index: number, patch: Partial<SessionExercise>) {
    props.setSession({
      ...props.session!,
      exercises: props.session!.exercises.map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item))
    });
  }

  function updateSet(exerciseIndex: number, setIndex: number, patch: Partial<SessionSet>) {
    const exercise = props.session!.exercises[exerciseIndex];
    updateExercise(exerciseIndex, {
      sets: exercise.sets.map((set, currentIndex) => (currentIndex === setIndex ? { ...set, ...patch } : set))
    });
  }

  return (
    <section className="stack gym-flow">
      <div className="panel-title">
        <h2>{props.session.templateNameSnapshot || 'Текущая тренировка'}</h2>
      </div>

      {props.session.exercises.map((exercise, exerciseIndex) => {
        const isExpanded = expandedExercises[exerciseIndex] ?? false;

        return (
          <article className="card session-exercise-card" key={`${exercise.exerciseId}-${exerciseIndex}`}>
            <button
              className="session-exercise-header"
              aria-expanded={isExpanded}
              onClick={() =>
                setExpandedExercises((state) => toggleExerciseDisclosureState(state, exerciseIndex))
              }
            >
              <span className="session-exercise-title">{getSessionExerciseTitle(exercise, props.exercises)}</span>
              {isSessionExerciseComplete(exercise) && (
                <span className="exercise-complete-indicator" aria-label="Все подходы выполнены">
                  <CircleCheck size={17} />
                </span>
              )}
              <ChevronDown className="session-exercise-chevron" size={20} aria-hidden="true" />
            </button>

            {isExpanded && (
              <div className="session-exercise-content">
                <div className="row">
                  <select aria-label="Упражнение" value={exercise.exerciseId} onChange={(event) => updateExercise(exerciseIndex, { exerciseId: event.target.value })}>
                    {!props.exercises.some(item => item.id === exercise.exerciseId) && (
                      <option value={exercise.exerciseId}>{getSessionExerciseTitle(exercise, props.exercises)}</option>
                    )}
                    {props.exercises.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                  <button
                    className="icon-button"
                    aria-label="Удалить упражнение"
                    onClick={() => {
                      setExpandedExercises((state) => removeExerciseDisclosureState(state, exerciseIndex));
                      props.setSession({
                        ...props.session!,
                        exercises: normalizeSessionExercises(
                          props.session!.exercises.filter((_, index) => index !== exerciseIndex)
                        )
                      });
                    }}
                  >
                    <Trash2 size={18} />
                  </button>
                </div>

                {exercise.sets.map((set, setIndex) => (
                  <div className="set-row session-set" key={setIndex}>
                    <select aria-label={`Тип подхода ${setIndex + 1}`} value={set.type} onChange={(event) => updateSet(exerciseIndex, setIndex, { type: event.target.value as SessionSet['type'] })}>
                      <option value="warmup">Разм.</option>
                      <option value="working">Раб.</option>
                    </select>
                    <label className="unit-field">
                      <input
                        type="number"
                        aria-label={`Вес, подход ${setIndex + 1}`}
                        inputMode="decimal"
                        step="0.5"
                        min="0"
                        placeholder="0 кг"
                        value={numberInputValue(set.actualWeightKg)}
                        onChange={(event) =>
                          updateSet(exerciseIndex, setIndex, { actualWeightKg: parseOptionalNumberInput(event.target.value) })
                        }
                      />
                      <span>кг</span>
                    </label>
                    <label className="unit-field">
                      <input
                        type="number"
                        aria-label={`Повторы, подход ${setIndex + 1}`}
                        inputMode="numeric"
                        step="1"
                        min="1"
                        placeholder="0 п."
                        value={numberInputValue(set.actualReps)}
                        onChange={(event) =>
                          updateSet(exerciseIndex, setIndex, { actualReps: parseOptionalNumberInput(event.target.value) })
                        }
                      />
                      <span>п.</span>
                    </label>
                    <button
                      className={set.completed ? 'icon-button done' : 'icon-button'}
                      aria-label={`Подход ${setIndex + 1} выполнен`}
                      aria-pressed={set.completed}
                      onClick={() => updateSet(exerciseIndex, setIndex, { completed: !set.completed })}
                    >
                      <Check size={18} />
                    </button>
                  </div>
                ))}

                <button
                  className="secondary"
                  onClick={() =>
                    updateExercise(exerciseIndex, {
                      sets: [
                        ...exercise.sets,
                        {
                          type: 'working',
                          plannedWeightKg: null,
                          plannedReps: null,
                          actualWeightKg: 0,
                          actualReps: 8,
                          completed: false,
                          order: exercise.sets.length
                        }
                      ]
                    })
                  }
                >
                  <Plus size={16} /> Подход
                </button>
              </div>
            )}
          </article>
        );
      })}

      <button
        className="secondary"
        disabled={props.exercises.length === 0}
        onClick={() => {
          setExpandedExercises((state) => appendExpandedExerciseDisclosureState(state));
          props.setSession({
            ...props.session!,
            exercises: [
              ...props.session!.exercises,
              {
                exerciseId: props.exercises[0].id,
                order: props.session!.exercises.length,
                sets: [
                  {
                    type: 'working',
                    plannedWeightKg: null,
                    plannedReps: null,
                    actualWeightKg: 0,
                    actualReps: 8,
                    completed: false,
                    order: 0
                  }
                ]
              }
            ]
          });
        }}
      >
        <ListPlus size={18} /> Добавить упражнение
      </button>

      <div className="gym-action-bar" ref={finishBarRef}>
        <button onMouseDown={(event) => event.preventDefault()} onClick={(event) => {
          event.currentTarget.focus({ preventScroll: true });
          setFinishStep('finish');
        }}>
          <Check size={18} aria-hidden="true" /> Завершить тренировку
        </button>
      </div>
      {isFinishOpen && (
        <div className="modal-backdrop gym-sheet-backdrop" role="presentation">
          <section className="plan-dialog gym-finish-dialog" ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="gym-finish-title">
            <div className="dialog-header">
              <span className="dialog-spacer" aria-hidden="true" />
              <h2 id="gym-finish-title">{finishStep === 'cancel' ? 'Отменить тренировку?' : 'Завершение тренировки'}</h2>
              <button className="icon-button" aria-label={finishStep === 'cancel' ? 'Назад к завершению' : 'Закрыть завершение'} disabled={pending} onClick={closeDialog}><X size={18} /></button>
            </div>
            <div className="dialog-body gym-finish-actions">
              {pending && <p className="muted" role="status">{finishStep === 'cancel' ? 'Отменяем тренировку…' : 'Сохраняем тренировку…'}</p>}
              {dialogError && <p className="form-error" role="alert">{dialogError}</p>}
              {finishStep === 'cancel' ? <>
                <p>Введённые подходы будут потеряны.</p>
                <button className="danger" disabled={pending} onClick={() => void submitWorkout('cancel')}>Отменить тренировку</button>
              </> : <>
                <p className="muted">{props.session.templateId
                  ? 'Исходный план обновится по этой тренировке.'
                  : 'Тренировка сохранится в историю. Исходного плана нет.'}</p>
                <button disabled={pending} onClick={() => void submitWorkout('finish')}>Завершить тренировку</button>
                <button className="danger gym-cancel-action" disabled={pending} onClick={() => {
                  setDialogError(undefined);
                  setFinishStep('cancel');
                }}>Отменить тренировку</button>
              </>}
              <button className="secondary" disabled={pending} onClick={() => {
                setDialogError(undefined);
                setFinishStep(null);
              }}>Продолжить тренировку</button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}


export function GymScreen(props: {
  draft: SessionDraft;
  onStart: (id: string) => Promise<void>;
  onComplete: () => Promise<string | undefined>;
  onCancel: () => Promise<string | undefined>;
  onOpenTemplates: () => void;
}) {
  const session = useSyncExternalStore(props.draft.subscribe, props.draft.read, props.draft.read);
  const plans = useScreenData<PlanList>(session ? undefined : '/api/templates/summary');
  const catalog = useScreenData<Exercise[]>(session ? '/api/exercises' : undefined);
  return <>
    <ReadStatus resource={plans} label="планы" />
    <ReadStatus resource={catalog} label="каталог упражнений" />
    {(session || plans.data) && <SessionPanel key={session?.id ?? 'picker'} session={session}
      setSession={props.draft.write} exercises={catalog.data ?? []} templates={plans.data?.items ?? []}
      onStart={props.onStart} onComplete={props.onComplete} onCancel={props.onCancel} onOpenTemplates={props.onOpenTemplates} />}
  </>;
}
