const CLASSES=new Set(["101","102","201","202","301","302"]);
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store"}});
const validDay=s=>/^\\d{4}-\\d{2}-\\d{2}$/.test(s||"");
export async function onRequest({request,env}) {
 if(request.method!=="POST")return json({error:"روش درخواست نامعتبر است."},405);
 const path=new URL(request.url).pathname.split("/").pop();
 let b={};try{b=await request.json()}catch{return json({error:"اطلاعات ارسالی نامعتبر است."},400)}
 const admin= new Set(["admin-check","window","roster","report"]).has(path);
 if(admin && (!env.TEACHER_PASSWORD || request.headers.get("x-teacher-password")!==env.TEACHER_PASSWORD))return json({error:"رمز معلم نادرست است."},401);
 if(!env.DB)return json({error:"پایگاه داده هنوز به پروژه متصل نشده است."},500);
 try{
  if(path==="admin-check")return json({ok:true});
  if(path==="attendance"){
   const name=String(b.fullName||"").trim().replace(/\\s+/g," "),c=String(b.classCode||"");
   if(name.length<3||name.length>80||!CLASSES.has(c))return json({error:"نام یا کلاس معتبر نیست."},400);
   const day=new Date().toISOString().slice(0,10),w=await env.DB.prepare("SELECT start_time,end_time FROM attendance_windows WHERE class_code=? AND day=?").bind(c,day).first();
   if(!w)return json({error:"بازه ثبت حضور برای این کلاس امروز تنظیم نشده است."},403);
   const now=new Date().toISOString().slice(11,16);
   if(now<w.start_time||now>w.end_time)return json({error:`زمان ثبت حضور از ${w.start_time} تا ${w.end_time} است.`},403);
   try{await env.DB.prepare("INSERT INTO attendance(class_code,day,full_name) VALUES(?,?,?)").bind(c,day,name).run()}
   catch(e){if(String(e).includes("UNIQUE"))return json({error:"این نام قبلاً برای این کلاس امروز ثبت شده است."},409);throw e}
   return json({ok:true,message:"حضور شما ثبت شد."});
  }
  if(path==="window"){
   const {classCode:c,day,start,end}=b;
   if(!CLASSES.has(c)||!validDay(day)||!/^\\d{2}:\\d{2}$/.test(start||"")||!/^\\d{2}:\\d{2}$/.test(end||"")||start>=end)return json({error:"کلاس، تاریخ یا بازه زمانی معتبر نیست."},400);
   await env.DB.prepare("INSERT INTO attendance_windows(class_code,day,start_time,end_time) VALUES(?,?,?,?) ON CONFLICT(class_code,day) DO UPDATE SET start_time=excluded.start_time,end_time=excluded.end_time").bind(c,day,start,end).run();
   return json({message:"بازه زمانی ذخیره شد."});
  }
  if(path==="roster"){
   const c=String(b.classCode||""),names=Array.isArray(b.names)?b.names:[];
   if(!CLASSES.has(c)||names.length>100)return json({error:"فهرست یا کلاس معتبر نیست."},400);
   await env.DB.prepare("DELETE FROM students WHERE class_code=?").bind(c).run();
   for(const n0 of names){const n=String(n0).trim().replace(/\\s+/g," ").slice(0,80);if(n)await env.DB.prepare("INSERT OR IGNORE INTO students(class_code,full_name) VALUES(?,?)").bind(c,n).run()}
   return json({message:`${names.length} نام در فهرست کلاس ذخیره شد.`});
  }
  if(path==="report"){
   const c=String(b.classCode||""),day=String(b.day||""),month=String(b.month||"");
   if(!CLASSES.has(c))return json({error:"کلاس معتبر نیست."},400);
   if(b.monthly){
    const res=await env.DB.prepare("SELECT s.full_name AS name, COUNT(a.id) AS count FROM students s LEFT JOIN attendance a ON a.class_code=s.class_code AND a.full_name=s.full_name AND substr(a.day,1,7)=? WHERE s.class_code=? GROUP BY s.id ORDER BY s.full_name").bind(month,c).all();
    const days=await env.DB.prepare("SELECT DISTINCT day FROM attendance WHERE class_code=? AND substr(day,1,7)=? ORDER BY day").bind(c,month).all();
    return json({rows:res.results,days:days.results});
   }
   if(!validDay(day))return json({error:"تاریخ معتبر نیست."},400);
   const p=await env.DB.prepare("SELECT full_name FROM attendance WHERE class_code=? AND day=? ORDER BY full_name").bind(c,day).all();
   const s=await env.DB.prepare("SELECT full_name FROM students WHERE class_code=? ORDER BY full_name").bind(c).all();
   const present=p.results.map(x=>x.full_name),set=new Set(present.map(x=>x.toLocaleLowerCase("fa")));
   return json({present,absent:s.results.map(x=>x.full_name).filter(x=>!set.has(x.toLocaleLowerCase("fa")))});
  }
  return json({error:"مسیر پیدا نشد."},404);
 }catch(e){return json({error:"خطای سرور: "+String(e.message||e)},500)}
}
