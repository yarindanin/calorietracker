"use client";

import { useEffect, useMemo, useState } from "react";
import { hasSupabaseEnv, supabase } from "@/lib/supabase";
import {
  formatIsraeliDateTime,
  getCurrentLocalDateTimeInput,
  getTodayRange,
} from "@/lib/date";
import type { MealRow, NutritionEstimate } from "@/types/meal";

const BUCKET_NAME = "meal-images";

const totalsFromMeals = (meals: MealRow[]) =>
  meals.reduce(
    (acc, meal) => ({
      calories: acc.calories + meal.calories,
      protein: acc.protein + meal.protein,
      carbs: acc.carbs + meal.carbs,
      fat: acc.fat + meal.fat,
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 },
  );

export default function HomePage() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [mealDateTime, setMealDateTime] = useState(getCurrentLocalDateTimeInput());
  const [analysis, setAnalysis] = useState<NutritionEstimate | null>(null);
  const [meals, setMeals] = useState<MealRow[]>([]);
  const [loadingMeals, setLoadingMeals] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!previewUrl) return;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const setFileWithPreview = (file: File | null) => {
    setSelectedFile(file);
    setPreviewUrl(file ? URL.createObjectURL(file) : null);
  };

  const loadTodayMeals = async () => {
    setLoadingMeals(true);
    setError(null);

    const { startIso, endIso } = getTodayRange();
    const { data, error: fetchError } = await supabase
      .from("meals")
      .select("*")
      .gte("meal_time", startIso)
      .lte("meal_time", endIso)
      .order("meal_time", { ascending: false });

    if (fetchError) {
      setError(`שגיאה בטעינת הארוחות: ${fetchError.message}`);
      setLoadingMeals(false);
      return;
    }

    setMeals((data ?? []) as MealRow[]);
    setLoadingMeals(false);
  };

  useEffect(() => {
    if (!hasSupabaseEnv) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadTodayMeals();
  }, []);

  const dailyTotals = useMemo(() => totalsFromMeals(meals), [meals]);

  const handleAnalyze = async () => {
    if (!selectedFile) {
      setError("נא לבחור תמונה לפני הניתוח.");
      return;
    }
    if (!hasSupabaseEnv) {
      setError("חסרים משתני Supabase בקובץ .env.local");
      return;
    }

    setError(null);
    setMessage(null);
    setAnalyzing(true);

    const formData = new FormData();
    formData.append("image", selectedFile);

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        body: formData,
      });

      const data = (await response.json()) as NutritionEstimate & { error?: string };

      if (!response.ok) {
        throw new Error(data.error || "הניתוח נכשל.");
      }

      setAnalysis(data);
      setMessage("הניתוח הושלם. אפשר לשמור את הארוחה ליומן.");
    } catch (analyzeError) {
      const messageText =
        analyzeError instanceof Error ? analyzeError.message : "שגיאה לא צפויה בניתוח.";
      setError(messageText);
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSaveMeal = async () => {
    if (!selectedFile || !analysis) {
      setError("צריך לבצע ניתוח תמונה לפני שמירה.");
      return;
    }
    if (!hasSupabaseEnv) {
      setError("חסרים משתני Supabase בקובץ .env.local");
      return;
    }

    setSaving(true);
    setError(null);
    setMessage(null);

    try {
      const fileExtension = selectedFile.name.split(".").pop() || "jpg";
      const fileName = `${Date.now()}-${crypto.randomUUID()}.${fileExtension}`;
      const filePath = `meals/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from(BUCKET_NAME)
        .upload(filePath, selectedFile, {
          cacheControl: "3600",
          upsert: false,
        });

      if (uploadError) {
        throw new Error(`שגיאה בהעלאת תמונה: ${uploadError.message}`);
      }

      const { data: publicData } = supabase.storage
        .from(BUCKET_NAME)
        .getPublicUrl(filePath);

      const mealIso = new Date(mealDateTime).toISOString();
      const { error: insertError } = await supabase.from("meals").insert({
        meal_time: mealIso,
        image_path: filePath,
        image_url: publicData.publicUrl,
        food_name: analysis.foodName,
        calories: analysis.calories,
        protein: analysis.protein,
        carbs: analysis.carbs,
        fat: analysis.fat,
      });

      if (insertError) {
        throw new Error(`שגיאה בשמירת הארוחה: ${insertError.message}`);
      }

      setMessage("הארוחה נשמרה בהצלחה.");
      setFileWithPreview(null);
      setAnalysis(null);
      setMealDateTime(getCurrentLocalDateTimeInput());
      await loadTodayMeals();
    } catch (saveError) {
      const messageText = saveError instanceof Error ? saveError.message : "שמירה נכשלה.";
      setError(messageText);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 py-8 px-4" dir="rtl">
      <main className="mx-auto flex w-full max-w-6xl flex-col gap-6">
        <header className="rounded-2xl bg-white p-6 shadow-sm">
          <h1 className="text-3xl font-bold text-slate-900">יומן קלוריות חכם</h1>
          <p className="mt-2 text-slate-600">
            העלאת תמונת אוכל, ניתוח אוטומטי עם Gemini ושמירה לסיכום יומי ב-Supabase.
          </p>
        </header>

        <section className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl bg-white p-6 shadow-sm">
            <h2 className="text-xl font-semibold text-slate-900">הוספת ארוחה</h2>
            <div className="mt-4 space-y-4">
              <label className="block text-sm font-medium text-slate-700">
                תמונת אוכל
              </label>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={(event) => {
                  const file = event.target.files?.[0] ?? null;
                  setFileWithPreview(file);
                  setAnalysis(null);
                  setMessage(null);
                }}
                className="w-full rounded-lg border border-slate-200 bg-white p-2 text-sm"
              />

              <label className="block text-sm font-medium text-slate-700">
                תאריך ושעת הארוחה
              </label>
              <input
                type="datetime-local"
                value={mealDateTime}
                onChange={(event) => setMealDateTime(event.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white p-2 text-sm"
              />

              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="תצוגה מקדימה"
                  className="h-56 w-full rounded-xl object-cover"
                />
              ) : (
                <div className="flex h-56 items-center justify-center rounded-xl border border-dashed border-slate-300 text-sm text-slate-500">
                  לא נבחרה תמונה עדיין
                </div>
              )}

              <div className="flex flex-wrap gap-3">
                <button
                  onClick={handleAnalyze}
                  disabled={analyzing || !selectedFile}
                  className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {analyzing ? "מנתח תמונה..." : "ניתוח עם Gemini"}
                </button>
                <button
                  onClick={handleSaveMeal}
                  disabled={saving || !analysis || !selectedFile}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving ? "שומר..." : "שמירה ליומן"}
                </button>
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-white p-6 shadow-sm">
            <h2 className="text-xl font-semibold text-slate-900">תוצאות ניתוח</h2>
            {!analysis ? (
              <p className="mt-4 text-slate-500">לא בוצע ניתוח עדיין.</p>
            ) : (
              <div className="mt-4 space-y-3 text-slate-700">
                <p>
                  <span className="font-semibold">שם מזון משוער: </span>
                  {analysis.foodName}
                </p>
                <p>
                  <span className="font-semibold">קלוריות: </span>
                  {analysis.calories}
                </p>
                <p>
                  <span className="font-semibold">חלבון: </span>
                  {analysis.protein.toFixed(1)} גרם
                </p>
                <p>
                  <span className="font-semibold">פחמימות: </span>
                  {analysis.carbs.toFixed(1)} גרם
                </p>
                <p>
                  <span className="font-semibold">שומן: </span>
                  {analysis.fat.toFixed(1)} גרם
                </p>
              </div>
            )}

            {message && (
              <p className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">
                {message}
              </p>
            )}
            {error && (
              <p className="mt-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>
            )}
            {!hasSupabaseEnv && (
              <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
                צריך להגדיר משתני Supabase ב-<code>.env.local</code> לפני שמירה/טעינה.
              </p>
            )}
          </div>
        </section>

        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <h2 className="text-xl font-semibold text-slate-900">סיכום יומי</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-4">
            <div className="rounded-xl bg-slate-100 p-4">
              <p className="text-sm text-slate-500">קלוריות</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">{dailyTotals.calories}</p>
            </div>
            <div className="rounded-xl bg-slate-100 p-4">
              <p className="text-sm text-slate-500">חלבון</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {dailyTotals.protein.toFixed(1)}g
              </p>
            </div>
            <div className="rounded-xl bg-slate-100 p-4">
              <p className="text-sm text-slate-500">פחמימות</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {dailyTotals.carbs.toFixed(1)}g
              </p>
            </div>
            <div className="rounded-xl bg-slate-100 p-4">
              <p className="text-sm text-slate-500">שומן</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {dailyTotals.fat.toFixed(1)}g
              </p>
            </div>
          </div>

          <div className="mt-6">
            <h3 className="text-lg font-semibold text-slate-900">ארוחות היום</h3>
            {loadingMeals ? (
              <p className="mt-3 text-slate-500">טוען ארוחות...</p>
            ) : meals.length === 0 ? (
              <p className="mt-3 text-slate-500">אין ארוחות שמורות להיום.</p>
            ) : (
              <div className="mt-4 space-y-3">
                {meals.map((meal) => (
                  <article
                    key={meal.id}
                    className="flex flex-col gap-3 rounded-xl border border-slate-200 p-4 sm:flex-row"
                  >
                    <img
                      src={meal.image_url}
                      alt={meal.food_name}
                      className="h-24 w-full rounded-lg object-cover sm:w-32"
                    />
                    <div className="flex-1 text-sm text-slate-700">
                      <p className="text-base font-semibold text-slate-900">{meal.food_name}</p>
                      <p className="mt-1">
                        זמן ארוחה: <span className="font-medium">{formatIsraeliDateTime(meal.meal_time)}</span>
                      </p>
                      <p className="mt-1">
                        {meal.calories} קלוריות | חלבון {Number(meal.protein).toFixed(1)}g | פחמימות{" "}
                        {Number(meal.carbs).toFixed(1)}g | שומן {Number(meal.fat).toFixed(1)}g
                      </p>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
