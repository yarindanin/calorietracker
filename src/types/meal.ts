export type NutritionEstimate = {
  foodName: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
};

export type MealRow = {
  id: string;
  created_at: string;
  meal_time: string;
  image_url: string;
  image_path: string;
  food_name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
};
