import React, { useEffect, useMemo, useState } from 'react';
import {
  BriefcaseBusiness, Search, MapPin, Bookmark, Bell, Menu, X, Sun, Moon,
  Building2, Users, FileText, MessageCircle, LayoutDashboard, Plus, ChevronRight,
  ShieldCheck, Clock3, SlidersHorizontal, Globe2, LogIn, LogOut, UserRound,
  CalendarDays, Star, Send, CheckCircle2, AlertCircle, ExternalLink, Sparkles
} from 'lucide-react';
import { supabase, isSupabaseConfigured } from './supabase';

const demoJobs = [
  { id:'demo-1', title:'Product Designer', company:'Northstar Labs', location:'Remote · Global', type:'Full-time', salary:'$65,000–$90,000', category:'Design', description:'Shape clear, accessible product experiences with a collaborative international team.', verified:true, remote:true },
  { id:'demo-2', title:'Frontend Developer', company:'Kopano Digital', location:'Gaborone, Botswana', type:'Full-time', salary:'BWP 18,000–25,000 / month', category:'Technology', description:'Build fast, accessible web experiences and work closely with product and design.', verified:true, remote:false },
  { id:'demo-3', title:'Marketing Associate', company:'Orbit Commerce', location:'Cape Town, South Africa', type:'Hybrid', salary:'Market-related', category:'Marketing', description:'Support campaigns, research audiences and measure growth across channels.', verified:false, remote:false },
  { id:'demo-4', title:'Customer Support Specialist', company:'Cloudline', location:'Remote · Africa', type:'Contract', salary:'$1,200–$1,700 / month', category:'Customer Service', description:'Help customers solve problems through thoughtful, clear communication.', verified:true, remote:true },
  { id:'demo-5', title:'Finance Assistant', company:'Metsi Group', location:'Nairobi, Kenya', type:'Full-time', salary:'KES 90,000–120,000 / month', category:'Finance', description:'Support reporting, reconciliations and day-to-day finance operations.', verified:true, remote:false }
];

const categories = ['All categories','Technology','Design','Finance','Marketing','Healthcare','Education','Engineering','Customer Service','Operations','Sales','Hospitality','Government','Other'];
const navItems = [
  ['Discover', Search], ['My applications', FileText], ['Saved jobs', Bookmark],
  ['Messages', MessageCircle], ['Interviews', CalendarDays], ['Profile', UserRound],
  ['For employers', Building2], ['Admin', ShieldCheck]
];

function App() {
  const [session,setSession] = useState(null);
  const [profile,setProfile] = useState(null);
  const [jobs,setJobs] = useState(demoJobs);
  const [applications,setApplications] = useState([]);
  const [saved,setSaved] = useState([]);
  const [active,setActive] = useState('Discover');
  const [query,setQuery] = useState('');
  const [location,setLocation] = useState('');
  const [category,setCategory] = useState('All categories');
  const [jobType,setJobType] = useState('Any type');
  const [selected,setSelected] = useState(null);
  const [theme,setTheme] = useState(localStorage.getItem('britume-theme') || 'dark');
  const [menuOpen,setMenuOpen] = useState(false);
  const [authOpen,setAuthOpen] = useState(false);
  const [authMode,setAuthMode] = useState('signin');
  const [notice,setNotice] = useState('');
  const [loading,setLoading] = useState(false);
  const [showPost,setShowPost] = useState(false);
  const [showProfile,setShowProfile] = useState(false);
  const [form,setForm] = useState({title:'',company:'',location:'',type:'Full-time',salary:'',category:'Technology',description:'',remote:false});
  const [authForm,setAuthForm] = useState({email:'',password:'',name:''});

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('britume-theme',theme);
  },[theme]);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({data}) => setSession(data.session));
    const {data:{subscription}} = supabase.auth.onAuthStateChange((_event,next) => setSession(next));
    return () => subscription.unsubscribe();
  },[]);

  useEffect(() => {
    if (!supabase) return;
    setJobs([]);
    (async () => {
      const {data: remoteJobs, error} = await supabase.from('jobs').select('*, companies(name, verified)').eq('status','published').order('created_at',{ascending:false}).limit(100);
      if (!error && remoteJobs) setJobs(remoteJobs.map(j => ({...j, company:j.companies?.name || 'Company', verified:j.companies?.verified || false, type:j.employment_type, salary:j.salary_range})));
      if (error) console.error('Could not load live jobs:', error.message);
    })();
  },[]);

  useEffect(() => {
    if (!supabase || !session?.user) { setProfile(null); setApplications([]); setSaved([]); return; }
    (async () => {
      const {data: p} = await supabase.from('profiles').select('*').eq('id',session.user.id).maybeSingle();
      setProfile(p || null);
      const {data: apps} = await supabase.from('applications').select('*, jobs(title, company_id)').eq('applicant_id',session.user.id);
      if (apps) setApplications(apps);
      const {data: saves} = await supabase.from('saved_jobs').select('job_id').eq('user_id',session.user.id);
      if (saves) setSaved(saves.map(x=>x.job_id));
    })();
  },[session]);

  const filtered = useMemo(() => jobs.filter(j => {
    const hay = [j.title,j.company,j.location,j.description,j.category].join(' ').toLowerCase();
    return hay.includes(query.toLowerCase()) &&
      (!location || (j.location||'').toLowerCase().includes(location.toLowerCase())) &&
      (category==='All categories' || j.category===category) &&
      (jobType==='Any type' || j.type===jobType);
  }),[jobs,query,location,category,jobType]);

  const flash = (msg) => { setNotice(msg); window.setTimeout(()=>setNotice(''),3600); };
  const signOut = async () => { if (supabase) await supabase.auth.signOut(); setSession(null); setProfile(null); flash('Signed out.'); };
  const authenticate = async (e) => {
    e.preventDefault();
    if (!supabase) { flash('Connect Supabase in .env to enable real accounts.'); return; }
    setLoading(true);
    try {
      if (authMode==='signup') {
        const {error} = await supabase.auth.signUp({email:authForm.email,password:authForm.password,options:{data:{full_name:authForm.name}}});
        if (error) throw error;
        flash('Account created. Check your email to confirm your address.');
      } else {
        const {error} = await supabase.auth.signInWithPassword({email:authForm.email,password:authForm.password});
        if (error) throw error;
        setAuthOpen(false); flash('Welcome back.');
      }
    } catch(err) { flash(err.message); }
    finally { setLoading(false); }
  };
  const googleSignIn = async () => {
    if (!supabase) return flash('Connect Supabase in .env to enable Google sign-in.');
    const {error} = await supabase.auth.signInWithOAuth({provider:'google',options:{redirectTo:window.location.origin}});
    if (error) flash(error.message);
  };

  const apply = async (job) => {
    if (!session) { setAuthOpen(true); return flash('Sign in to apply for a job.'); }
    if (!supabase || String(job.id).startsWith('demo-')) return flash('This is a sample listing. Connect Supabase and select a live listing to apply.');
    if (supabase && !String(job.id).startsWith('demo-')) {
      const {error} = await supabase.from('applications').insert({job_id:job.id,applicant_id:session.user.id,status:'submitted'});
      if (error) return flash(error.code === '23505' ? 'You have already applied for this job.' : error.message);
    }
    setApplications(old => old.some(a=>a.job_id===job.id || a.job?.id===job.id) ? old : [...old,{job_id:job.id,status:'submitted',job}]);
    flash('Application submitted successfully.');
  };
  const toggleSave = async (job) => {
    if (!session) { setAuthOpen(true); return flash('Sign in to save jobs.'); }
    const exists = saved.includes(job.id);
    if (!supabase || String(job.id).startsWith('demo-')) return flash('Connect Supabase to save real job listings.');
    if (supabase && !String(job.id).startsWith('demo-')) {
      const result = exists
        ? await supabase.from('saved_jobs').delete().eq('job_id',job.id).eq('user_id',session.user.id)
        : await supabase.from('saved_jobs').insert({job_id:job.id,user_id:session.user.id});
      if (result.error) return flash(result.error.message);
    }
    setSaved(old=>exists?old.filter(x=>x!==job.id):[...old,job.id]);
  };
  const postJob = async (e) => {
    e.preventDefault();
    if (!session) { setAuthOpen(true); return flash('Sign in before posting a job.'); }
    if (!form.title || !form.company || !form.location || !form.description) return flash('Please complete all required fields.');
    if (supabase) {
      const {data:company,error:companyError} = await supabase.from('companies').select('id,verified').eq('owner_id',session.user.id).maybeSingle();
      if (companyError) return flash(companyError.message);
      if (!company) return flash('Create a company profile and submit verification before posting.');
      const {error} = await supabase.from('jobs').insert({company_id:company.id,title:form.title,location:form.location,employment_type:form.type,salary_range:form.salary,category:form.category,description:form.description,remote:form.remote,status:company.verified?'published':'pending_review'});
      if (error) return flash(error.message);
      flash(company.verified?'Job published.':'Job submitted for review while company verification is pending.');
      const {data} = await supabase.from('jobs').select('*, companies(name,verified)').eq('status','published').order('created_at',{ascending:false}).limit(100);
      if (data) setJobs(data.map(j=>({...j,company:j.companies?.name || 'Company',verified:j.companies?.verified || false})));
    } else {
      const newJob={...form,id:'local-'+Date.now(),company:form.company,verified:false};
      setJobs(old=>[newJob,...old]); flash('Demo job added locally. Connect Supabase to publish for everyone.');
    }
    setShowPost(false); setForm({title:'',company:'',location:'',type:'Full-time',salary:'',category:'Technology',description:'',remote:false});
  };
  const title = active==='Discover'?'Find your next opportunity':active;
  const userRole = profile?.role || 'job_seeker';

  return <div className="app-shell">
    <header className="topbar">
      <button className="icon-btn mobile-menu" onClick={()=>setMenuOpen(!menuOpen)} aria-label="Menu">{menuOpen?<X/>:<Menu/>}</button>
      <div className="brand" onClick={()=>setActive('Discover')}><span className="brand-mark"><BriefcaseBusiness size={19}/></span><span>BRITUME <b>JOBS</b></span></div>
      <div className="top-search"><Search size={17}/><input value={query} onChange={e=>{setQuery(e.target.value);setActive('Discover')}} placeholder="Job title, skill or company"/><kbd>⌘ K</kbd></div>
      <div className="top-actions">
        <button className="icon-btn" onClick={()=>setTheme(theme==='dark'?'light':'dark')} title="Toggle theme">{theme==='dark'?<Sun/>:<Moon/>}</button>
        <button className="icon-btn notification-btn" onClick={()=>setActive('Notifications')} title="Notifications"><Bell/></button>
        {session ? <button className="avatar" onClick={()=>setActive('Profile')}>{(profile?.full_name||session.user.email||'U').slice(0,1).toUpperCase()}</button> : <button className="btn btn-primary small" onClick={()=>setAuthOpen(true)}>Sign in</button>}
      </div>
    </header>

    <div className="layout">
      <aside className={`sidebar ${menuOpen?'open':''}`}>
        <div className="workspace-label">WORKSPACE</div>
        {navItems.map(([label,Icon])=><button key={label} className={`nav-item ${active===label?'active':''}`} onClick={()=>{setActive(label);setMenuOpen(false)}}><Icon size={18}/><span>{label}</span>{label==='My applications'&&applications.length>0?<small>{applications.length}</small>:null}</button>)}
        <div className="sidebar-bottom">
          <div className="help-card"><div className="help-icon"><ShieldCheck size={19}/></div><b>Safer hiring starts here</b><p>Look for verified company profiles and report suspicious listings.</p><button onClick={()=>flash('Safety guidance: never pay to apply, and never share passwords or one-time codes.')}>Safety centre <ChevronRight size={14}/></button></div>
          <div className="sidebar-user">{session?<><div className="avatar mini">{(profile?.full_name||session.user.email||'U').slice(0,1).toUpperCase()}</div><div className="user-meta"><b>{profile?.full_name||'Your account'}</b><span>{session.user.email}</span></div><button className="icon-btn tiny" onClick={signOut} title="Sign out"><LogOut size={16}/></button></>:<><div className="avatar mini">B</div><div className="user-meta"><b>Guest account</b><span>Explore opportunities</span></div></>}</div>
        </div>
      </aside>

      <main className="main-content">
        {active==='Discover' && <>
          <section className="hero">
            <div className="hero-copy"><div className="eyebrow"><Sparkles size={14}/> CAREERS WITHOUT BORDERS</div><h1>Make your next move<br/><span>count.</span></h1><p>Discover meaningful opportunities and connect with employers around the world.</p><div className="hero-points"><span><CheckCircle2 size={15}/> Curated opportunities</span><span><Globe2 size={15}/> Global discovery</span><span><ShieldCheck size={15}/> Safer hiring tools</span></div></div>
            <div className="hero-art"><div className="orbit orbit-one"></div><div className="orbit orbit-two"></div><div className="hero-card"><div className="hero-card-top"><span className="dot"></span><span className="dot"></span><span className="dot"></span><span className="hero-card-label">YOUR NEXT CHAPTER</span></div><div className="hero-card-icon"><BriefcaseBusiness size={30}/></div><div className="hero-card-line wide"></div><div className="hero-card-line"></div><div className="hero-card-bottom"><span>Opportunity awaits</span><span className="hero-arrow">↗</span></div></div><div className="float-tag tag-a"><span className="tag-check">✓</span> Verified employers</div><div className="float-tag tag-b"><Globe2 size={15}/> Worldwide roles</div></div>
          </section>
          <section className="stats-row"><div><b>{jobs.length}+</b><span>Opportunities listed</span></div><div><b>Global</b><span>Discover worldwide</span></div><div><b>One profile</b><span>Your career toolkit</span></div></section>
          <section className="search-panel">
            <div className="section-heading"><div><div className="eyebrow muted">OPPORTUNITY FINDER</div><h2>Find work that fits you</h2></div><button className="text-btn" onClick={()=>{setQuery('');setLocation('');setCategory('All categories');setJobType('Any type')}}><SlidersHorizontal size={15}/> Clear filters</button></div>
            <div className="filter-grid"><label className="field"><span>KEYWORD</span><div className="field-input"><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Role, skill or company"/></div></label><label className="field"><span>LOCATION</span><div className="field-input"><MapPin size={17}/><input value={location} onChange={e=>setLocation(e.target.value)} placeholder="City, country or remote"/></div></label><label className="field"><span>CATEGORY</span><select value={category} onChange={e=>setCategory(e.target.value)}>{categories.map(c=><option key={c}>{c}</option>)}</select></label><label className="field"><span>EMPLOYMENT</span><select value={jobType} onChange={e=>setJobType(e.target.value)}>{['Any type','Full-time','Part-time','Contract','Temporary','Internship','Hybrid'].map(c=><option key={c}>{c}</option>)}</select></label></div>
          </section>
          <section className="jobs-section"><div className="section-heading"><div><div className="eyebrow muted">HAND-PICKED FOR YOUR SEARCH</div><h2>Latest opportunities <span className="count-pill">{filtered.length}</span></h2></div><button className="text-btn" onClick={()=>flash('Recommendations become personalised when your profile and skills are completed.')}>Recommended for you <ChevronRight size={15}/></button></div>
            <div className="jobs-grid">{filtered.map(job=><JobCard key={job.id} job={job} saved={saved.includes(job.id)} onSave={()=>toggleSave(job)} onOpen={()=>setSelected(job)}/>)}</div>
            {filtered.length===0&&<div className="empty"><Search size={26}/><b>No matching jobs yet</b><span>Try another keyword or broaden your filters.</span></div>}
          </section>
        </>}

        {active==='My applications'&&<Page title="My applications" subtitle="Keep track of every opportunity you pursue."><div className="application-list">{applications.length?applications.map((a,i)=><div className="application-row" key={a.id||i}><div className="company-logo">{(a.job?.company||a.jobs?.title||'J').slice(0,1)}</div><div className="grow"><b>{a.job?.title||a.jobs?.title||'Job application'}</b><span>{a.job?.company||'Application submitted'}</span></div><span className="status">{a.status||'submitted'}</span></div>):<Empty icon={FileText} title="No applications yet" text="When you apply for a job, its progress will appear here."/>}</div></Page>}
        {active==='Saved jobs'&&<Page title="Saved jobs" subtitle="Keep interesting opportunities close."><div className="jobs-grid">{jobs.filter(j=>saved.includes(j.id)).map(job=><JobCard key={job.id} job={job} saved onSave={()=>toggleSave(job)} onOpen={()=>setSelected(job)}/>)}</div>{!saved.length&&<Empty icon={Bookmark} title="Nothing saved yet" text="Save jobs to return to them later."/>}</Page>}
        {active==='Messages'&&<Page title="Messages" subtitle="Keep conversations about opportunities in one place."><Empty icon={MessageCircle} title="Your inbox is ready" text="Messaging becomes available when you connect Supabase and have an application conversation." /></Page>}
        {active==='Interviews'&&<Page title="Interview schedule" subtitle="Stay prepared for your next conversation."><Empty icon={CalendarDays} title="No interviews scheduled" text="Interview invitations and meeting details will appear here." /></Page>}
        {active==='Notifications'&&<Page title="Notifications" subtitle="Important updates about your career activity."><Empty icon={Bell} title="You're all caught up" text="Application updates and interview invitations will appear here." /></Page>}
        {active==='Profile'&&<Page title="Your professional profile" subtitle="Build a profile that helps employers understand your experience."><ProfilePanel session={session} profile={profile} onEdit={()=>setShowProfile(true)} onSignIn={()=>setAuthOpen(true)}/></Page>}
        {active==='For employers'&&<Page title="Build your team" subtitle="Reach candidates, manage opportunities and organise recruitment."><div className="employer-grid"><div className="employer-card"><Building2/><h3>Company profile</h3><p>Introduce your organisation, add its location and submit company documents for verification.</p><button className="btn btn-secondary" onClick={()=>flash('Company profile setup is available after connecting Supabase and signing in.')}>Set up company <ChevronRight size={15}/></button></div><div className="employer-card"><Plus/><h3>Publish a role</h3><p>Create a clear job listing with responsibilities, location, salary and employment type.</p><button className="btn btn-primary" onClick={()=>setShowPost(true)}>Post a job <Plus size={15}/></button></div><div className="employer-card"><Users/><h3>Recruitment workspace</h3><p>Review applicants, organise interviews and communicate with candidates.</p><button className="btn btn-secondary" onClick={()=>flash('Applicant management is enabled after backend setup.')}>Explore workspace <ChevronRight size={15}/></button></div></div><div className="notice-box"><ShieldCheck/><div><b>Verification before trust</b><p>Company email and supporting company documents should be checked before a verified badge is granted. A badge is not a guarantee of job quality.</p></div></div></Page>}
        {active==='Admin'&&<Page title="Administration" subtitle="Moderation and platform oversight."><div className="notice-box"><ShieldCheck/><div><b>Restricted administrator area</b><p>Only accounts explicitly assigned the admin role in the database should access moderation tools. Never make a user an admin from the public signup form.</p></div></div><div className="admin-grid"><div><span>Review queue</span><b>—</b><small>Pending company and job reviews</small></div><div><span>Reports</span><b>—</b><small>Flagged employers and listings</small></div><div><span>Audit trail</span><b>Enabled in schema</b><small>Important admin actions</small></div></div></Page>}
      </main>
    </div>

    {selected&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setSelected(null)}}><div className="modal job-modal"><button className="modal-close" onClick={()=>setSelected(null)}><X/></button><div className="modal-eyebrow">JOB OPPORTUNITY</div><div className="detail-head"><div className="company-logo large">{(selected.company||'B').slice(0,1)}</div><div><h2>{selected.title}</h2><p>{selected.company} {selected.verified&&<span className="verified"><ShieldCheck size={13}/> Verified</span>}</p></div></div><div className="detail-meta"><span><MapPin size={15}/>{selected.location}</span><span><Clock3 size={15}/>{selected.type}</span><span><BriefcaseBusiness size={15}/>{selected.salary||'Salary not disclosed'}</span></div><h3>About this role</h3><p className="detail-description">{selected.description}</p><div className="notice-box compact"><AlertCircle/><p>Never pay an application fee or share account passwords or one-time security codes with a recruiter.</p></div><div className="modal-actions"><button className="btn btn-secondary" onClick={()=>toggleSave(selected)}><Bookmark size={16}/>{saved.includes(selected.id)?'Saved':'Save job'}</button><button className="btn btn-primary" onClick={()=>apply(selected)}>Apply now <Send size={16}/></button></div></div></div>}

    {showPost&&<Modal title="Create a job listing" subtitle="Be clear, accurate and inclusive." onClose={()=>setShowPost(false)}><form className="stack-form" onSubmit={postJob}><Field label="Job title *"><input required value={form.title} onChange={e=>setForm({...form,title:e.target.value})} placeholder="e.g. Operations Manager"/></Field><Field label="Company name *"><input required value={form.company} onChange={e=>setForm({...form,company:e.target.value})} placeholder="Company name"/></Field><Field label="Location *"><input required value={form.location} onChange={e=>setForm({...form,location:e.target.value})} placeholder="City, country or Remote"/></Field><div className="two-fields"><Field label="Employment type"><select value={form.type} onChange={e=>setForm({...form,type:e.target.value})}>{['Full-time','Part-time','Contract','Temporary','Internship','Hybrid'].map(x=><option>{x}</option>)}</select></Field><Field label="Category"><select value={form.category} onChange={e=>setForm({...form,category:e.target.value})}>{categories.slice(1).map(x=><option>{x}</option>)}</select></Field></div><Field label="Salary range"><input value={form.salary} onChange={e=>setForm({...form,salary:e.target.value})} placeholder="Include currency and pay period"/></Field><Field label="Description *"><textarea required rows="5" value={form.description} onChange={e=>setForm({...form,description:e.target.value})} placeholder="Responsibilities, requirements and benefits..."/></Field><label className="check-line"><input type="checkbox" checked={form.remote} onChange={e=>setForm({...form,remote:e.target.checked})}/> Remote-friendly role</label><button className="btn btn-primary full">Submit job listing <Send size={16}/></button></form></Modal>}
    {authOpen&&<Modal title={authMode==='signin'?'Welcome back':'Create your BRITUME account'} subtitle="One profile for your next career move." onClose={()=>setAuthOpen(false)}><form className="stack-form" onSubmit={authenticate}>{authMode==='signup'&&<Field label="Full name"><input required value={authForm.name} onChange={e=>setAuthForm({...authForm,name:e.target.value})} placeholder="Your full name"/></Field>}<Field label="Email address"><input type="email" required value={authForm.email} onChange={e=>setAuthForm({...authForm,email:e.target.value})} placeholder="you@example.com"/></Field><Field label="Password"><input type="password" required minLength="8" value={authForm.password} onChange={e=>setAuthForm({...authForm,password:e.target.value})} placeholder="At least 8 characters"/></Field><button className="btn btn-primary full" disabled={loading}>{loading?'Please wait...':authMode==='signin'?'Sign in':'Create account'} <ChevronRight size={16}/></button></form><div className="or-line"><span>OR</span></div><button className="btn btn-secondary full" onClick={googleSignIn}>Continue with Google <ExternalLink size={15}/></button><p className="switch-auth">{authMode==='signin'?"New to BRITUME?":"Already have an account?"} <button onClick={()=>setAuthMode(authMode==='signin'?'signup':'signin')}>{authMode==='signin'?'Create account':'Sign in'}</button></p><p className="fine-print">By continuing, you agree to use the platform responsibly. Keep your password and verification codes private.</p></Modal>}
    {showProfile&&<Modal title="Edit your profile" subtitle="Add only information you are comfortable sharing." onClose={()=>setShowProfile(false)}><ProfileEditor session={session} profile={profile} onDone={()=>{setShowProfile(false);flash('Profile changes saved when connected.')}}/></Modal>}
    {notice&&<div className="toast"><CheckCircle2 size={17}/>{notice}</div>}
    <footer className="footer"><span>© {new Date().getFullYear()} BRITUME Jobs</span><span>Opportunity with integrity.</span><span><button onClick={()=>flash('Privacy policy and terms should be reviewed before public launch.')}>Privacy & safety</button> · <button onClick={()=>flash('Contact the BRITUME Jobs support team.')}>Help</button></span></footer>
  </div>;
}

function JobCard({job,saved,onSave,onOpen}) {
  return <article className="job-card"><div className="job-card-top"><div className="company-logo">{(job.company||'B').slice(0,1)}</div><button className={`save-btn ${saved?'saved':''}`} onClick={onSave} aria-label="Save job"><Bookmark size={17} fill={saved?'currentColor':'none'}/></button></div><div className="job-company">{job.company} {job.verified&&<span className="verified"><ShieldCheck size={12}/> Verified</span>}</div><h3>{job.title}</h3><div className="job-tags"><span>{job.type}</span>{job.remote&&<span>Remote</span>}<span>{job.category}</span></div><div className="job-info"><span><MapPin size={14}/>{job.location}</span><b>{job.salary||'Salary not disclosed'}</b></div><div className="job-card-bottom"><span className="posted"><Clock3 size={13}/> Recently listed</span><button className="text-btn" onClick={onOpen}>View details <ChevronRight size={15}/></button></div></article>;
}
function Page({title,subtitle,children}) { return <section className="page"><div className="page-heading"><div className="eyebrow muted">BRITUME WORKSPACE</div><h1>{title}</h1><p>{subtitle}</p></div>{children}</section>; }
function Empty({icon:Icon,title,text}) { return <div className="empty"><Icon size={27}/><b>{title}</b><span>{text}</span></div>; }
function Field({label,children}) { return <label className="field"><span>{label}</span>{children}</label>; }
function Modal({title,subtitle,onClose,children}) { return <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}><div className="modal"><button className="modal-close" onClick={onClose}><X/></button><div className="modal-eyebrow">BRITUME JOBS</div><h2>{title}</h2><p className="modal-subtitle">{subtitle}</p>{children}</div></div>; }
function ProfilePanel({session,profile,onEdit,onSignIn}) { return session?<div className="profile-panel"><div className="profile-banner"><div className="profile-avatar">{(profile?.full_name||session.user.email||'U').slice(0,1).toUpperCase()}</div><div><h2>{profile?.full_name||'Your name'}</h2><p>{session.user.email}</p><span className="status">{profile?.role||'job_seeker'}</span></div></div><div className="notice-box"><FileText/><div><b>Your CV and qualifications</b><p>Add your experience, education and skills. Only upload qualification documents when requested for a legitimate verification process.</p></div></div><button className="btn btn-primary" onClick={onEdit}>Edit profile</button></div>:<Empty icon={UserRound} title="Create your career profile" text="Sign in to build a professional profile, manage your CV and track applications."/>; }
function ProfileEditor({session,profile,onDone}) {
  const [name,setName]=useState(profile?.full_name||'');
  const [headline,setHeadline]=useState(profile?.headline||'');
  const [location,setLocation]=useState(profile?.location||'');
  const [skills,setSkills]=useState((profile?.skills||[]).join(', '));
  const save=async(e)=>{e.preventDefault();if(supabase&&session){const {error}=await supabase.from('profiles').upsert({id:session.user.id,full_name:name,headline,location,skills:skills.split(',').map(x=>x.trim()).filter(Boolean)});if(error)return alert(error.message);}onDone();};
  return <form className="stack-form" onSubmit={save}><Field label="Full name"><input value={name} onChange={e=>setName(e.target.value)}/></Field><Field label="Professional headline"><input value={headline} onChange={e=>setHeadline(e.target.value)} placeholder="e.g. Junior software developer"/></Field><Field label="Location"><input value={location} onChange={e=>setLocation(e.target.value)} placeholder="City, country"/></Field><Field label="Skills (comma separated)"><input value={skills} onChange={e=>setSkills(e.target.value)} placeholder="JavaScript, communication, research"/></Field><button className="btn btn-primary full">Save profile</button></form>;
}
export default App;
