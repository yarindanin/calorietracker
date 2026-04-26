# Calorie Tracker (Hebrew UI)

אפליקציית מעקב קלוריות עם:
- העלאת/צילום תמונת אוכל
- ניתוח אוטומטי עם Google Gemini Vision (קלוריות, חלבון, פחמימות, שומן)
- שמירת ארוחות עם תאריך ושעה מדויקים
- סיכום יומי של סך קלוריות ומאקרו
- Supabase למסד נתונים ולשמירת תמונות

## 1) התקנה והרצה

```bash
npm install
npm run dev
```

האפליקציה תעלה בכתובת [http://localhost:3000](http://localhost:3000).

## 2) הגדרת מפתחות API

1. צור קובץ חדש בשם `.env.local` בתיקיית הפרויקט.
2. העתק לתוכו את הערכים מ-`.env.local.example`.
3. מלא את הערכים האמיתיים:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
GEMINI_API_KEY=YOUR_GEMINI_API_KEY
```

### מאיפה להביא כל מפתח?
- `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY`: מתוך Supabase Project Settings > API.
- `GEMINI_API_KEY`: מ-[Google AI Studio](https://aistudio.google.com/) (יצירת API key ל-Gemini).

## 3) הגדרת Supabase (טבלה + Storage)

1. פתח את Supabase SQL Editor.
2. הרץ את הקובץ `supabase/schema.sql`.
3. הקובץ יוצר:
   - טבלה `public.meals`
   - RLS policies לקריאה/כתיבה בסיסיות
   - bucket ציבורי בשם `meal-images` לשמירת תמונות

## 4) איך זה עובד

- לחיצה על "ניתוח עם Gemini" שולחת את התמונה ל-API פנימי (`/api/analyze`).
- ה-API קורא ל-Gemini Vision ומחזיר JSON של ערכים תזונתיים.
- לחיצה על "שמירה ליומן" מעלה את התמונה ל-Supabase Storage ושומרת רשומת ארוחה בטבלת `meals`.
- בחלק התחתון מוצגים סיכום יומי ורשימת ארוחות של היום.

## הערות אבטחה

- בפרויקט זה אין מערכת משתמשים (Auth), ולכן המדיניות פתוחה ל-`anon` כדי לאפשר התחלה מהירה.
- לפני מעבר לפרודקשן מומלץ להוסיף Supabase Auth ולהקשיח RLS לפי משתמש.
