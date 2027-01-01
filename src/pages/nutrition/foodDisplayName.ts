import nutritionData from '../../data/StudentLife_Nutrition.json';

type DatabaseFoodName = { id: string; name?: string; nameTr?: string };
const databaseNames = new Map((nutritionData.foods as DatabaseFoodName[]).map((food) => [food.id, food]));

export function foodDisplayName(meal: Record<string, unknown>, isTurkish: boolean): string {
  const food = typeof meal.foodId === 'string' ? databaseNames.get(meal.foodId) : undefined;
  if (food) return (isTurkish ? food.nameTr : food.name) || food.name || food.nameTr || '';
  return typeof meal.name === 'string' ? meal.name : '';
}
