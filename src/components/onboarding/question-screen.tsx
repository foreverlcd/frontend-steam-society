"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  LargeQuestion,
  QuestionField,
} from "@/components/forms/question-field";
import { FlowActions, FlowTitle } from "@/components/layout/flow-shell";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { getErrorMessage, isUnauthorized } from "@/lib/api/errors";
import { updateOnboarding, type OnboardingData } from "@/lib/api/onboarding";
import { useAuth } from "@/lib/auth/auth-context";
import {
  buildAnswersPayload,
  PRIMARY_AREA_CODE,
  SUBAREA_CODE,
  validateStep,
  type FieldErrors,
} from "@/lib/onboarding/answers";
import type { OnboardingScreen } from "@/lib/onboarding/screens";

/** Asks one thing, saves it and moves on. */
export function QuestionScreen({
  data,
  screen,
  answers,
  onAnswers,
  onSaved,
  submitLabel,
  skipLabel,
}: {
  data: OnboardingData;
  screen: OnboardingScreen;
  answers: Record<string, unknown>;
  onAnswers: (answers: Record<string, unknown>) => void;
  /** Also gives what was sent: skipping changes the answers. */
  onSaved: (data: OnboardingData, sent: Record<string, unknown>) => void;
  submitLabel: string;
  /** Offers to leave the question unanswered. */
  skipLabel?: string;
}) {
  const { refresh } = useAuth();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const single = screen.questions.length === 1;

  useEffect(() => {
    window.scrollTo?.(0, 0);
    formRef.current?.querySelector("h1")?.focus();
  }, []);

  function handleChange(code: string, value: unknown) {
    const next = { ...answers, [code]: value };

    if (code === "primaryAreaId" && answers.primaryAreaId !== value) {
      next.areaIds = [];
    }

    onAnswers(next);
    setErrors({});
    setFormError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (saving) return;

    const found = validateStep(
      { code: screen.key, title: screen.title, questions: screen.questions },
      answers,
      data.options,
    );

    if (Object.keys(found).length > 0) {
      setErrors(found);
      return;
    }

    await save(answers);
  }

  async function save(values: Record<string, unknown>) {
    setSaving(true);
    setFormError(null);

    try {
      onSaved(
        await updateOnboarding({
          version: data.version,
          answers: buildAnswersPayload(data.steps, values, data.options),
        }),
        values,
      );
    } catch (caught) {
      if (isUnauthorized(caught)) {
        await refresh();
        return;
      }

      setFormError(getErrorMessage(caught));
    } finally {
      setSaving(false);
    }
  }

  function handleSkip() {
    const next = { ...answers };
    for (const { code } of screen.questions) delete next[code];
    if (screen.key === PRIMARY_AREA_CODE) next[SUBAREA_CODE] = [];
    onAnswers(next);
    void save(next);
  }

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      className="flex flex-1 flex-col"
      noValidate
    >
      {single ? null : (
        <FlowTitle title={screen.title} description={screen.description} />
      )}
      <div className="flex flex-col gap-5 pb-6">
        {screen.questions.map((question) => (
          <LargeQuestion key={question.code} value={single}>
            <QuestionField
              question={
                single
                  ? {
                      ...question,
                      label: screen.title,
                      help: screen.description,
                    }
                  : question
              }
              answers={answers}
              options={data.options}
              error={errors[question.code]}
              onChange={handleChange}
            />
          </LargeQuestion>
        ))}
        {formError ? <Alert tone="error">{formError}</Alert> : null}
      </div>
      <FlowActions>
        <Button type="submit" size="lg" className="w-full" loading={saving}>
          {submitLabel}
        </Button>
        {skipLabel ? (
          <Button
            type="button"
            size="lg"
            variant="secondary"
            className="w-full"
            disabled={saving}
            onClick={handleSkip}
          >
            {skipLabel}
          </Button>
        ) : null}
      </FlowActions>
    </form>
  );
}
