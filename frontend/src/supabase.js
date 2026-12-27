import {createClient} from '@supabase/supabase-js';
const url=import.meta.env.VITE_SUPABASE_URL;
const key=import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const configured=Boolean(url&&key&&!url.includes('YOUR_PROJECT')&&!key.includes('YOUR_PUBLISHABLE')&&/^https:\/\//.test(url));
export const db=configured?createClient(url,key):null;
export const returnUrl=()=>window.location.origin+window.location.pathname;
export async function getExpenses(userId){
  let result=[];
  for(let from=0;;from+=500){
    const {data,error}=await db.from('expenses').select('*').eq('user_id',userId).order('date',{ascending:false}).order('id',{ascending:true}).range(from,from+499);
    if(error)throw error;
    result.push(...data);
    if(data.length<500)return result;
  }
}
