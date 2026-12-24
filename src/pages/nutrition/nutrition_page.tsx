import { useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import AppLayout from '../../components/AppLayout';
import { useUserRecords } from '../../hooks/useUserRecords';
import { saveUserRecord } from '../../services/firestore_service';
import NutritionTabs from './nutrition_tabs';
import './nutrition.css';

type Meal = Record<string, unknown> & { id:string; date?:string; calories?:number; protein?:number; carbohydrates?:number; fat?:number; name?:string; mealType?:string };
type Weight = Record<string,unknown> & { id:string; date?:string; weight?:number };
const dayKey=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
export default function NutritionOverviewPage(){
 const {i18n}=useTranslation(); const tr=i18n.resolvedLanguage?.startsWith('tr');
 const meals=useUserRecords<Meal>('meals'), weights=useUserRecords<Weight>('weightEntries'), settings=useUserRecords<Record<string,unknown>>('budgetSettings');
 const [target,setTarget]=useState(()=>Number(localStorage.getItem('nutritionDailyTarget')||2000)); const [editing,setEditing]=useState(false);
 const todays=meals.records.filter(m=>m.date===dayKey()); const sum=(key:'calories'|'protein'|'carbohydrates'|'fat')=>todays.reduce((n,m)=>n+(Number(m[key])||0),0);
 const lastWeight=weights.records.slice().sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')))[0]; const consumed=sum('calories');
 const savedSettings=settings.records.find(item=>item.id==='current');
 useEffect(()=>{if(savedSettings&&savedSettings.dailyCalorieGoal!==undefined)setTarget(Number(savedSettings.dailyCalorieGoal)||0)},[savedSettings?.dailyCalorieGoal]);
 const saveTarget=async(e:FormEvent)=>{e.preventDefault();localStorage.setItem('nutritionDailyTarget',String(target));try{await saveUserRecord('budgetSettings','current',{dailyCalorieGoal:target})}catch{}setEditing(false)};
 const date=new Intl.DateTimeFormat(tr?'tr-TR':'en-US',{dateStyle:'full'}).format(new Date());
 return <AppLayout activePage="nutrition" pageTitle={tr?'Beslenme':'Nutrition'}><div className="nutrition-page"><header className="nutrition-header"><p>{date}</p><a className="nutrition-action" href="/nutrition/food-diary">{tr?'Besin ekle':'Add food'}</a></header><NutritionTabs active="overview"/>
 {(Boolean(meals.error||weights.error)&&<p className="data-page-error">{tr?'Veriler yüklenemedi.':'Could not load records.'}</p>)}
 <div className="nutrition-grid"><section className="nutrition-card nutrition-stat"><span>{tr?'Günlük kalori hedefi':'Daily Calorie Target'}</span><strong>{target} kcal</strong><button className="nutrition-action" onClick={()=>setEditing(!editing)}>{tr?'Hedefi düzenle':'Edit target'}</button>{editing&&<form className="nutrition-form" onSubmit={saveTarget}><label>{tr?'Kalori hedefi':'Daily target'}<input type="number" min="1" value={target} onChange={e=>setTarget(Number(e.target.value))}/></label><button>{tr?'Kaydet':'Save'}</button></form>}</section><section className="nutrition-card nutrition-stat"><span>{tr?'Alınan kalori':'Consumed Calories'}</span><strong>{consumed} kcal</strong><small>{todays.length} {tr?'besin kaydı':'food entries'}</small></section><section className="nutrition-card nutrition-stat"><span>{tr?'Kalan kalori':'Remaining Calories'}</span><strong>{Math.max(0,target-consumed)} kcal</strong><small>{consumed>target?(tr?'Hedef aşıldı':'Target exceeded'):tr?'Günlük hedef':'Daily target'}</small></section></div>
 <div className="nutrition-grid"><section className="nutrition-card"><h2>{tr?'Kalori ilerlemesi':'Calorie Progress'}</h2><div className="nutrition-progress" style={{'--progress':`${Math.min(100,target?consumed/target*100:0)}%`} as React.CSSProperties}><div><strong>{Math.round(target?consumed/target*100:0)}%</strong><span>{tr?'tamamlandı':'complete'}</span></div></div></section><section className="nutrition-card"><h2>{tr?'Makro besinler':'Macronutrients'}</h2><div className="nutrition-macros"><div><small>Protein</small><strong>{sum('protein')} g</strong></div><div><small>{tr?'Karbonhidrat':'Carbohydrates'}</small><strong>{sum('carbohydrates')} g</strong></div><div><small>{tr?'Yağ':'Fat'}</small><strong>{sum('fat')} g</strong></div></div></section><section className="nutrition-card"><h2>{tr?'Kilo bilgisi':'Weight'}</h2><strong>{lastWeight?.weight??'—'} {lastWeight?.weight?'kg':''}</strong><p className="nutrition-muted">{lastWeight?.date|| (tr?'Henüz kilo kaydı yok':'No weight entries yet')}</p><a href="/nutrition/history">{tr?'Geçmişi gör →':'View history →'}</a></section></div>
 <section className="nutrition-card"><h2>{tr?'Günlük beslenme özeti':'Daily nutrition summary'}</h2>{todays.length?<div className="nutrition-list">{todays.slice(0,6).map(m=><div className="nutrition-row" key={m.id}><div className="nutrition-row-main"><strong>{m.name|| (tr?'Besin':'Food')}</strong><small>{m.mealType||''}</small></div><strong>{Number(m.calories)||0} kcal</strong></div>)}</div>:<p className="nutrition-muted">{tr?'Bugün henüz besin eklenmedi.':'No foods logged today yet.'}</p>}</section></div></AppLayout>
}
