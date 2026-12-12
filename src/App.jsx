import React, { useEffect, useMemo, useState } from "react";
import {
  Activity, Banknote, Bell, Building2, CalendarDays, CheckCircle2, ChevronDown,
  CircleHelp, ClipboardList, FileText, LayoutDashboard, LogOut, Menu, Plus,
  Settings, ShieldCheck, Users, Wallet, X
} from "lucide-react";
import { supabase, supabaseConfigured } from "./lib/supabase";

const STATES = [
  "Andhra Pradesh","Arunachal Pradesh","Assam","Bihar","Chhattisgarh","Goa","Gujarat",
  "Haryana","Himachal Pradesh","Jharkhand","Karnataka","Kerala","Madhya Pradesh",
  "Maharashtra","Manipur","Meghalaya","Mizoram","Nagaland","Odisha","Punjab",
  "Rajasthan","Sikkim","Tamil Nadu","Telangana","Tripura","Uttar Pradesh",
  "Uttarakhand","West Bengal","Andaman and Nicobar Islands","Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu","Delhi","Jammu and Kashmir",
  "Ladakh","Lakshadweep","Puducherry"
];

const money = value => new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", maximumFractionDigits: 0
}).format(Number(value || 0));

function Field({ label, children }) {
  return <label className="field"><span>{label}</span>{children}</label>;
}

function AuthScreen({ onSession }) {
  const [mode, setMode] = useState("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async e => {
    e.preventDefault(); setBusy(true); setError("");
    try {
      if (mode === "signup") {
        const { data, error: err } = await supabase.auth.signUp({
          email, password, options: { data: { full_name: fullName } }
        });
        if (err) throw err;
        if (data.session) onSession(data.session);
        else setError("Account created. Check your email to confirm your account, then sign in.");
      } else {
        const { data, error: err } = await supabase.auth.signInWithPassword({ email, password });
        if (err) throw err;
        onSession(data.session);
      }
    } catch (e2) { setError(e2.message); }
    finally { setBusy(false); }
  };
  return <div className="auth-wrap">
    <div className="auth-card">
      <Brand />
      <div className="auth-heading"><h1>{mode === "signin" ? "Welcome back" : "Create your account"}</h1>
        <p>Indian payroll and compliance management</p></div>
      <form onSubmit={submit} className="stack">
        {mode === "signup" && <Field label="Full name"><input required value={fullName} onChange={e=>setFullName(e.target.value)} placeholder="Your name" /></Field>}
        <Field label="Work email"><input required type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="name@company.com" /></Field>
        <Field label="Password"><input required minLength={8} type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters" /></Field>
        {error && <div className="notice">{error}</div>}
        <button className="primary full" disabled={busy}>{busy ? "Please wait…" : mode === "signin" ? "Sign in" : "Create account"}</button>
      </form>
      <button className="text-button" onClick={()=>{setMode(mode==="signin"?"signup":"signin");setError("");}}>
        {mode === "signin" ? "New to Payroll360? Create an account" : "Already registered? Sign in"}
      </button>
      <p className="tiny muted center">By continuing, you agree to your organisation's access and data policies.</p>
    </div>
  </div>;
}

function Brand() {
  return <div className="brand"><div className="brand-mark">R</div><div><b>ROOTTOO <span>PAYROLL360</span></b><small>INDIAN PAYROLL PLATFORM</small></div></div>;
}

function CompanyRequest({ user, onDone }) {
  const [form, setForm] = useState({ name:"", legal_name:"", gstin:"", state:"Karnataka", city:"", employee_count:"1-10", contact_phone:"" });
  const [busy,setBusy]=useState(false); const [error,setError]=useState(""); const [ok,setOk]=useState(false);
  const change = e => setForm({...form,[e.target.name]:e.target.value});
  const submit = async e => {
    e.preventDefault(); setBusy(true); setError("");
    try {
      const { error: err } = await supabase.from("company_requests").insert({
        ...form, employee_count: form.employee_count, requested_by:user.id,
        contact_email:user.email, status:"pending"
      });
      if(err) throw err; setOk(true); onDone?.();
    } catch(e2){setError(e2.message);}
    finally{setBusy(false);}
  };
  if(ok) return <div className="panel success-panel"><CheckCircle2 size={34}/><h2>Request submitted</h2><p>Your company registration is awaiting Roottoo Admin review. You will be able to access the company workspace after approval.</p></div>;
  return <div className="panel form-panel"><div className="section-title"><div><h2>Request company access</h2><p>Submit your organisation details for Roottoo approval.</p></div><Building2/></div>
    <form onSubmit={submit} className="form-grid">
      <Field label="Company / trade name"><input name="name" required value={form.name} onChange={change}/></Field>
      <Field label="Legal name"><input name="legal_name" value={form.legal_name} onChange={change}/></Field>
      <Field label="GSTIN (optional)"><input name="gstin" maxLength="15" value={form.gstin} onChange={change}/></Field>
      <Field label="State / Union Territory"><select name="state" value={form.state} onChange={change}>{STATES.map(s=><option key={s}>{s}</option>)}</select></Field>
      <Field label="City"><input name="city" value={form.city} onChange={change}/></Field>
      <Field label="Employee count"><select name="employee_count" value={form.employee_count} onChange={change}>{["1-10","11-25","26-50","51-100","101-250","251-500","500+"].map(s=><option key={s}>{s}</option>)}</select></Field>
      <Field label="Contact phone"><input name="contact_phone" value={form.contact_phone} onChange={change}/></Field>
      <div className="form-actions">{error&&<div className="notice">{error}</div>}<button className="primary" disabled={busy}>{busy?"Submitting…":"Submit company request"}</button></div>
    </form>
  </div>;
}

function App() {
  const [session,setSession]=useState(null);
  const [loading,setLoading]=useState(true);
  const [profile,setProfile]=useState(null);
  const [memberships,setMemberships]=useState([]);
  const [activeCompany,setActiveCompany]=useState(null);
  const [employees,setEmployees]=useState([]);
  const [requests,setRequests]=useState([]);
  const [tab,setTab]=useState("overview");
  const [sidebarOpen,setSidebarOpen]=useState(false);
  const [modal,setModal]=useState(false);
  const [employeeForm,setEmployeeForm]=useState({employee_code:"",first_name:"",last_name:"",email:"",department:"",designation:"",joining_date:"",employment_type:"permanent",basic_monthly:""});
  const [message,setMessage]=useState("");
  const [isPlatformAdmin,setIsPlatformAdmin]=useState(false);

  useEffect(()=>{
    if(!supabaseConfigured){setLoading(false);return;}
    supabase.auth.getSession().then(({data})=>{setSession(data.session);setLoading(false);});
    const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,s)=>{setSession(s);});
    return ()=>subscription.unsubscribe();
  },[]);

  useEffect(()=>{if(session) loadWorkspace(); else {setProfile(null);setMemberships([]);}},[session]);

  async function loadWorkspace(){
    const user=session.user;
    const [{data:p},{data:m},{data:a}] = await Promise.all([
      supabase.from("profiles").select("*").eq("id",user.id).maybeSingle(),
      supabase.from("company_users").select("*, companies(id,name,state,trial_ends_at,subscription_status,status)").eq("user_id",user.id).eq("status","active"),
      supabase.from("platform_admins").select("user_id").eq("user_id",user.id).maybeSingle()
    ]);
    setProfile(p); setMemberships(m||[]); setIsPlatformAdmin(Boolean(a));
    if(m?.length){setActiveCompany(m[0].companies); await loadEmployees(m[0].company_id);}
    if(a) await loadRequests();
  }
  async function loadEmployees(companyId){
    const {data,error}=await supabase.from("employees").select("*").eq("company_id",companyId).eq("is_active",true).order("created_at",{ascending:false});
    if(!error)setEmployees(data||[]);
  }
  async function loadRequests(){
    const {data}=await supabase.from("company_requests").select("*").eq("status","pending").order("created_at",{ascending:false});
    setRequests(data||[]);
  }
  async function chooseCompany(m){
    setActiveCompany(m.companies); await loadEmployees(m.company_id); setTab("overview");
  }
  async function addEmployee(e){
    e.preventDefault(); setMessage("");
    const {error}=await supabase.from("employees").insert({
      ...employeeForm, company_id:activeCompany.id,
      basic_monthly:Number(employeeForm.basic_monthly||0), created_by:session.user.id
    });
    if(error)setMessage(error.message); else {setModal(false);setEmployeeForm({employee_code:"",first_name:"",last_name:"",email:"",department:"",designation:"",joining_date:"",employment_type:"permanent",basic_monthly:""});await loadEmployees(activeCompany.id);setMessage("Employee added successfully.");}
  }
  async function archiveEmployee(id){
    if(!confirm("Archive this employee? Historical payroll records will be retained."))return;
    const {error}=await supabase.from("employees").update({is_active:false,updated_at:new Date().toISOString()}).eq("id",id);
    if(error)setMessage(error.message);else{await loadEmployees(activeCompany.id);setMessage("Employee archived.");}
  }
  async function approveRequest(req){
    const {error}=await supabase.rpc("approve_company_request",{p_request_id:req.id,p_trial_days:30});
    if(error)setMessage(error.message);else{setMessage("Company request approved and 30-day trial started.");await loadRequests();}
  }
  async function signOut(){await supabase.auth.signOut();setSession(null);}
  const nav=[["overview","Overview",LayoutDashboard],["employees","Employees",Users],["payroll","Payroll",Wallet],["compliance","Compliance",ShieldCheck],["reports","Reports",ClipboardList],["settings","Settings",Settings]];
  const canManage=memberships.some(m=>["owner","hr_admin","payroll_admin"].includes(m.role));
  const payrollSummary=useMemo(()=>({count:employees.length,basic:employees.reduce((s,e)=>s+Number(e.basic_monthly||0),0)}),[employees]);

  if(!supabaseConfigured)return <div className="auth-wrap"><div className="auth-card"><Brand/><h2>Connect your Supabase project</h2><p>Add your project URL and anon key to Netlify environment variables or a local <code>.env</code> file.</p><pre>VITE_SUPABASE_URL=…{"\n"}VITE_SUPABASE_ANON_KEY=…</pre><p className="tiny muted">See README.md for setup instructions.</p></div></div>;
  if(loading)return <div className="loading">Loading Payroll360…</div>;
  if(!session)return <AuthScreen onSession={setSession}/>;

  return <div className="app-shell">
    <aside className={`sidebar ${sidebarOpen?"open":""}`}>
      <div className="side-brand"><Brand/><button className="icon-btn mobile-only" onClick={()=>setSidebarOpen(false)}><X/></button></div>
      <div className="workspace-label">WORKSPACE</div>
      {memberships.length>1&&<select className="company-switch" value={activeCompany?.id||""} onChange={e=>chooseCompany(memberships.find(m=>m.company_id===e.target.value))}>{memberships.map(m=><option key={m.company_id} value={m.company_id}>{m.companies.name}</option>)}</select>}
      <nav>{nav.map(([id,label,Icon])=><button key={id} className={`nav-item ${tab===id?"active":""}`} onClick={()=>{setTab(id);setSidebarOpen(false);}}><Icon size={18}/>{label}</button>)}</nav>
      {isPlatformAdmin&&<><div className="workspace-label admin-label">PLATFORM</div><button className={`nav-item ${tab==="requests"?"active":""}`} onClick={()=>setTab("requests")}><Building2 size={18}/>Company requests <span className="count">{requests.length}</span></button></>}
      <div className="side-bottom"><div className="user-mini"><div className="avatar">{(profile?.full_name||session.user.email||"U").slice(0,1).toUpperCase()}</div><div><b>{profile?.full_name||"Account"}</b><small>{session.user.email}</small></div></div><button className="nav-item" onClick={signOut}><LogOut size={18}/>Sign out</button></div>
    </aside>
    <main className="main">
      <header className="topbar"><button className="icon-btn mobile-only" onClick={()=>setSidebarOpen(true)}><Menu/></button><div className="crumb">Payroll360 <span>/</span> {tab==="requests"?"Company requests":nav.find(n=>n[0]===tab)?.[1]}</div><div className="top-actions"><span className="trial-pill">TRIAL ENABLED AFTER APPROVAL</span><button className="icon-btn"><Bell size={18}/></button></div></header>
      <div className="content">
        {message&&<div className="notice success-notice">{message}<button onClick={()=>setMessage("")}><X size={14}/></button></div>}
        {!activeCompany&&!isPlatformAdmin&&<CompanyRequest user={session.user}/>}
        {isPlatformAdmin&&tab==="requests"&&<section><PageTitle title="Company registration requests" sub="Review onboarding requests and start a 30-day trial after approval."/><div className="panel"><div className="table-wrap"><table><thead><tr><th>Company</th><th>Contact</th><th>State</th><th>GSTIN</th><th>Submitted</th><th>Action</th></tr></thead><tbody>{requests.map(r=><tr key={r.id}><td><b>{r.name}</b><small>{r.legal_name}</small></td><td>{r.contact_email}<small>{r.contact_phone}</small></td><td>{r.state}</td><td>{r.gstin||"—"}</td><td>{new Date(r.created_at).toLocaleDateString("en-IN")}</td><td><button className="small-primary" onClick={()=>approveRequest(r)}>Approve + trial</button></td></tr>)}{!requests.length&&<tr><td colSpan="6" className="empty">No pending requests.</td></tr>}</tbody></table></div></div></section>}
        {activeCompany&&tab==="overview"&&<section><PageTitle title={`Welcome, ${profile?.full_name?.split(" ")[0]||"there"}`} sub={`${activeCompany.name} · ${activeCompany.state||"India"} · Payroll workspace`}/><div className="stats-grid"><Stat icon={Users} label="Active employees" value={payrollSummary.count}/><Stat icon={Banknote} label="Monthly basic salary" value={money(payrollSummary.basic)}/><Stat icon={CalendarDays} label="Payroll status" value="Not processed" compact/><Stat icon={Activity} label="Subscription" value={activeCompany.subscription_status||"Trial"} compact/></div><div className="two-col"><div className="panel"><h3>Getting started</h3><div className="check-row"><CheckCircle2/> Company workspace created</div><div className="check-row"><CheckCircle2/> User access established</div><div className="check-row pending"><CircleHelp/> Add employee records</div><div className="check-row pending"><CircleHelp/> Configure salary components</div><div className="check-row pending"><CircleHelp/> Review state compliance settings</div></div><div className="panel"><h3>Compliance guidance</h3><p className="muted">Configure your establishment's state, industry, employee category and applicable statutory rules before processing payroll.</p><div className="info-strip"><ShieldCheck/> Rules must be verified against official notifications and effective dates.</div></div></div></section>}
        {activeCompany&&tab==="employees"&&<section><PageTitle title="Employees" sub="Manage employee records for this company." action={canManage?<button className="primary" onClick={()=>setModal(true)}><Plus size={16}/> Add employee</button>:null}/><div className="panel"><div className="table-wrap"><table><thead><tr><th>Employee</th><th>Employee ID</th><th>Department</th><th>Designation</th><th>Joining date</th><th>Basic / month</th><th></th></tr></thead><tbody>{employees.map(e=><tr key={e.id}><td><b>{e.first_name} {e.last_name}</b><small>{e.email||"—"}</small></td><td>{e.employee_code||"—"}</td><td>{e.department||"—"}</td><td>{e.designation||"—"}</td><td>{e.joining_date||"—"}</td><td>{money(e.basic_monthly)}</td><td>{canManage&&<button className="icon-btn danger" title="Archive employee" onClick={()=>archiveEmployee(e.id)}>×</button>}</td></tr>)}{!employees.length&&<tr><td colSpan="7" className="empty">No employees yet. Add your first employee.</td></tr>}</tbody></table></div></div></section>}
        {activeCompany&&tab==="payroll"&&<section><PageTitle title="Payroll processing" sub="Create a payroll run after configuring salary components and applicable rules."/><div className="panel"><div className="feature-empty"><Wallet size={36}/><h3>Payroll engine workspace</h3><p>Employee master data is connected. The next setup step is salary structure configuration, then monthly payroll calculation and approval.</p><div className="notice">This foundation build does not submit statutory returns or initiate bank payments.</div></div></div></section>}
        {activeCompany&&tab==="compliance"&&<section><PageTitle title="Statutory compliance" sub="India-wide rule library with state and effective-date configuration."/><div className="stats-grid"><Stat icon={ShieldCheck} label="Coverage" value="28 States + 8 UTs" compact/><Stat icon={FileText} label="Rule status" value="Needs configuration" compact/><Stat icon={Bell} label="Notifications" value="Admin-reviewed" compact/></div><div className="panel"><h3>Compliance modules</h3><div className="compliance-grid">{["EPF / EPS","ESI","Professional Tax","Labour Welfare Fund","Income-tax / TDS","Minimum wages + VDA","Gratuity","Bonus","Leave and working hours"].map(x=><div className="compliance-item" key={x}><ShieldCheck/><span>{x}</span><small>Configure and verify</small></div>)}</div><p className="muted tiny">No statutory rate is assumed to be current by default. Add source notification, effective date, applicability and approval before activation.</p></div></section>}
        {activeCompany&&tab==="reports"&&<section><PageTitle title="Reports" sub="Payroll, employee and compliance reporting."/><div className="panel"><div className="feature-empty"><ClipboardList size={34}/><h3>Reports become available after payroll setup</h3><p>Planned reports include salary register, bank advice, payslip register, PF/ESI summaries, TDS, attendance, leave and full-and-final statements.</p></div></div></section>}
        {activeCompany&&tab==="settings"&&<section><PageTitle title="Company settings" sub="Organisation profile and subscription information."/><div className="panel settings-list"><div><b>{activeCompany.name}</b><span>{activeCompany.state}</span></div><div><b>Subscription</b><span>{activeCompany.subscription_status||"Trial"} · Ends {activeCompany.trial_ends_at?new Date(activeCompany.trial_ends_at).toLocaleDateString("en-IN"):"after approval"}</span></div><div><b>Access model</b><span>Company roles and row-level data isolation</span></div></div></section>}
      </div>
      <footer>Powered by <b>Roottoo Innovation</b><span>© {new Date().getFullYear()} Roottoo Payroll360</span></footer>
    </main>
    {modal&&<div className="modal-backdrop" onClick={()=>setModal(false)}><div className="modal" onClick={e=>e.stopPropagation()}><div className="modal-head"><h2>Add employee</h2><button className="icon-btn" onClick={()=>setModal(false)}><X/></button></div><form onSubmit={addEmployee} className="form-grid">
      {[
        ["employee_code","Employee ID"],["first_name","First name"],["last_name","Last name"],["email","Work email"],["department","Department"],["designation","Designation"],["joining_date","Joining date"],["basic_monthly","Monthly basic salary (₹)"]
      ].map(([key,label])=><Field key={key} label={label}><input required={["employee_code","first_name","joining_date"].includes(key)} type={key==="joining_date"?"date":key==="basic_monthly"?"number":"text"} min={key==="basic_monthly"?"0":undefined} value={employeeForm[key]} onChange={e=>setEmployeeForm({...employeeForm,[key]:e.target.value})}/></Field>)}
      <Field label="Employment type"><select value={employeeForm.employment_type} onChange={e=>setEmployeeForm({...employeeForm,employment_type:e.target.value})}>{["permanent","contract","intern","consultant","fixed_term"].map(x=><option key={x} value={x}>{x.replace("_"," ")}</option>)}</select></Field>
      <div className="form-actions"><button className="primary" type="submit">Save employee</button></div>
    </form></div></div>}
  </div>;
}

function PageTitle({title,sub,action}){return <div className="page-title"><div><h1>{title}</h1><p>{sub}</p></div>{action}</div>}
function Stat({icon:Icon,label,value,compact}){return <div className="stat-card"><div className="stat-icon"><Icon size={19}/></div><div><span>{label}</span><strong className={compact?"compact-value":""}>{value}</strong></div></div>}

export default App;