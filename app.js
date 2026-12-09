const $=id=>document.getElementById(id);
let teacherPassword="";
const today=()=>new Date().toISOString().slice(0,10);
$("day").value=today();
async function api(path,body={},admin=false){
 const r=await fetch("/api/"+path,{method:"POST",headers:{"content-type":"application/json",...(admin?{"x-teacher-password":teacherPassword}:{})},body:JSON.stringify(body)});
 const data=await r.json().catch(()=>({error:"پاسخ نامعتبر از سرور"}));
 if(!r.ok)throw new Error(data.error||"خطا در ارتباط با سرور");return data;
}
function show(id,msg){$(id).textContent=msg}
$("submitAttendance").onclick=async()=>{
 const fullName=$("student").value.trim(),classCode=$("classCode").value;
 if(!fullName||!classCode)return show("studentMsg","نام و کلاس را کامل کنید.");
 $("submitAttendance").disabled=true;
 try{const x=await api("attendance",{fullName,classCode});show("studentMsg",x.message);if(x.ok)$("student").value="";}
 catch(e){show("studentMsg",e.message)}finally{$("submitAttendance").disabled=false}
};
$("login").onclick=async()=>{
 teacherPassword=$("password").value;
 try{await api("admin-check",{},true);$("teacherPanel").classList.remove("hidden");show("teacherMsg","ورود موفق بود.");}
 catch(e){teacherPassword="";show("teacherMsg",e.message)}
};
$("saveWindow").onclick=async()=>{try{let x=await api("window",{classCode:$("adminClass").value,day:$("day").value,start:$("start").value,end:$("end").value},true);show("teacherMsg",x.message)}catch(e){show("teacherMsg",e.message)}};
$("saveRoster").onclick=async()=>{try{let names=$("roster").value.split(/\n/).map(x=>x.trim()).filter(Boolean);let x=await api("roster",{classCode:$("adminClass").value,names},true);show("teacherMsg",x.message)}catch(e){show("teacherMsg",e.message)}};
async function getReport(monthly=false){
 try{let x=await api("report",{classCode:$("adminClass").value,day:$("day").value,month:$("day").value.slice(0,7),monthly},true);
 let html=`<h3>${monthly?"گزارش ماهانه":"گزارش روزانه"} کلاس ${$("adminClass").value}</h3>`;
 if(monthly){html+=`<p>تعداد روزهای ثبت‌شده: ${x.days.length}</p><table><tr><th>نام</th><th>تعداد حضور</th></tr>${x.rows.map(r=>`<tr><td>${esc(r.name)}</td><td>${r.count}</td></tr>`).join("")}</table>`}
 else{html+=`<p>حاضر: ${x.present.length} | غایب: ${x.absent.length}</p><h4>حاضران</h4><ul>${x.present.map(esc).map(n=>`<li>${n}</li>`).join("")}</ul><h4>غایبان</h4><ul>${x.absent.map(esc).map(n=>`<li>${n}</li>`).join("")}</ul>`}
 $("reportArea").innerHTML=html;
 }catch(e){show("teacherMsg",e.message)}
}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
$("report").onclick=()=>getReport(false);$("monthly").onclick=()=>getReport(true);$("print").onclick=()=>window.print();
