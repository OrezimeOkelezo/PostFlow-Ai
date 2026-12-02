import { useEffect, useMemo, useState } from "react";
import { Query, TablesDB } from "appwrite";
import type { Models } from "appwrite";
import { Activity, ArrowLeft, ArrowRight, Clock3, Globe2, Menu, Search, ShieldCheck, Sparkles } from "lucide-react";
import BrandMark from "./BrandMark";
import { client } from "../lib/appwrite";
import "./newsroom.css";

type Story = Models.Row & { title:string; slug:string; summary:string; content:string; category:string; imageUrl?:string; sourceUrl:string; sourceName:string; publishedAt?:string; tags?:string[] };
const db = new TablesDB(client);
const categories = ["Top stories","World","Africa","Nigeria","Politics","Business","Technology","Science","Health","Sports","Entertainment"];
const categoryValue:Record<string,string> = { "Top stories":"", World:"World", Africa:"Africa", Nigeria:"Nigeria", Politics:"Politics", Business:"Business", Technology:"Technology", Science:"Science", Health:"Health", Sports:"Sports", Entertainment:"Entertainment" };

export default function Newsroom() {
  const [category,setCategory]=useState("Top stories");
  const [stories,setStories]=useState<Story[]>([]);
  const [busy,setBusy]=useState(true);
  const [error,setError]=useState("");
  const [search,setSearch]=useState("");
  const [mobileMenu,setMobileMenu]=useState(false);
  const [selected,setSelected]=useState<Story|null>(null);
  async function load(next=category) {
    setBusy(true); setError("");
    try {
      const queries=[Query.equal("status","published"),Query.orderDesc("publishedAt"),Query.limit(60)];
      if(categoryValue[next]) queries.push(Query.equal("category",categoryValue[next]));
      const result=await db.listRows({databaseId:"postflow-main",tableId:"news_articles",queries,ttl:0});
      setStories(result.rows as unknown as Story[]);
    } catch(e) {
      setError(e instanceof Error?e.message:"Could not load published articles.");
      setStories([]);
    } finally { setBusy(false); }
  }
  useEffect(()=>{void load("Top stories");},[]);
  const filtered=useMemo(()=>stories.filter(s=>(s.title+" "+s.summary+" "+s.sourceName).toLowerCase().includes(search.toLowerCase())),[stories,search]);
  const date=(value?:string)=>value?new Date(value).toLocaleDateString(undefined,{year:"numeric",month:"short",day:"numeric"}):"Recently published";
  return <div className="newsroom">
    <header className="news-header"><a className="news-brand" href="#top" onClick={()=>setSelected(null)}><BrandMark size={34}/><span>POSTFLOW<span> AI</span></span></a><button className="news-menu" onClick={()=>setMobileMenu(v=>!v)} aria-label="Toggle navigation"><Menu/></button><nav className={mobileMenu?"news-nav open":"news-nav"}><a href="#latest" onClick={()=>setSelected(null)}>Latest news</a><a href="#about">About</a><a className="news-admin" href="/PostFlow-Ai/?studio=1">Creator dashboard <ArrowRight size={15}/></a></nav></header>
    <main id="top">
      {!selected?<><section className="news-hero"><div className="news-hero-copy"><span className="news-kicker"><span/> GLOBAL NEWSROOM</span><h1>The world moves.<br/><em>Stay in the flow.</em></h1><p>Independent global perspectives, source-led reporting and clear stories across the topics shaping our world.</p><a href="#latest" className="news-cta">Explore the latest <ArrowRight size={17}/></a></div><div className="news-hero-art"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="globe"><Globe2 size={116} strokeWidth={0.8}/></div><span className="orbit-label label-one">WORLD</span><span className="orbit-label label-two">AFRICA</span><span className="orbit-label label-three">TECH</span></div></section>
      <section className="news-live"><span><Activity size={15}/> POSTFLOW NEWSROOM</span><span>Original articles with links to source reporting</span></section>
      <section id="latest" className="latest-section"><div className="latest-heading"><div><span className="news-kicker">THE NEWSROOM</span><h2>Latest stories</h2><p>Explore published reporting from around the world.</p></div><label className="news-search"><Search size={16}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search headlines"/></label></div>
      <div className="news-categories">{categories.map(c=><button key={c} className={category===c?"active":""} onClick={()=>{setCategory(c);void load(c);}}>{c}</button>)}</div>
      {busy?<div className="news-state"><span className="news-spinner"/><b>Loading the newsroom</b><p>Finding published POSTFLOW stories...</p></div>:error?<div className="news-state"><b>Newsroom temporarily unavailable</b><p>{error}</p><button onClick={()=>void load()}>Try again</button></div>:filtered.length===0?<div className="news-state"><b>No published stories yet</b><p>When you publish your first article from the creator dashboard, it will appear here.</p><a className="news-admin" href="/PostFlow-Ai/?studio=1">Open creator dashboard <ArrowRight size={15}/></a></div>:<div className="story-grid">{filtered.map((s,i)=><article className="story-card" key={s.$id}><button className="story-open" onClick={()=>{setSelected(s);window.scrollTo({top:0,behavior:"smooth"});}} aria-label={"Read "+s.title}>{s.imageUrl?<img className="story-photo" src={s.imageUrl} alt=""/>:<div className="story-image"><span>{s.category.toUpperCase()}</span><Globe2 size={35}/><small>{String(i+1).padStart(2,"0")}</small></div>}<div className="story-body"><div className="story-meta"><span>{s.category}</span><span>{date(s.publishedAt)}</span></div><h3>{s.title}</h3><p className="story-summary">{s.summary}</p><div className="story-foot"><span><Clock3 size={13}/>{s.sourceName}</span><span>Read story <ArrowRight size={14}/></span></div></div></button></article>)}</div>}
      </section></>:<section className="article-detail"><button className="text-button" onClick={()=>setSelected(null)}><ArrowLeft size={16}/> Back to latest stories</button><span className="news-kicker">{selected.category.toUpperCase()} · {date(selected.publishedAt)}</span><h1>{selected.title}</h1><p className="article-summary">{selected.summary}</p>{selected.imageUrl&&<img className="article-hero-image" src={selected.imageUrl} alt="Featured visual for this article"/>}<div className="article-copy">{selected.content.split(/\n\s*\n/).map((p,i)=><p key={i}>{p}</p>)}</div><div className="article-source"><ShieldCheck size={18}/><span>Source reporting: <a href={selected.sourceUrl} target="_blank" rel="noreferrer">{selected.sourceName}</a></span></div></section>}
      <section className="news-principles" id="about"><div><ShieldCheck size={23}/><h3>Source-led reporting</h3><p>Articles link to their source reporting and should be checked for accuracy before publication.</p></div><div><Sparkles size={23}/><h3>AI-assisted newsroom</h3><p>AI helps prepare original drafts and editorial visuals. Human review remains important.</p></div><div><Globe2 size={23}/><h3>A global perspective</h3><p>Explore stories across regions and topics, with room for local perspectives.</p></div></section>
    </main><footer className="news-footer"><a className="news-brand" href="#top"><BrandMark size={25}/><span>POSTFLOW<span> AI</span></span></a><span>Discover. Understand. Stay informed.</span><a href="/PostFlow-Ai/?studio=1">Creator access</a></footer>
  </div>;
}
