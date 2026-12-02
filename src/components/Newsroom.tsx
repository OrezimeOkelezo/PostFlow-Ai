import { useEffect, useMemo, useState } from "react";
import { Functions } from "appwrite";
import { Activity, ArrowRight, Clock3, Globe2, Menu, Search, ShieldCheck, Sparkles } from "lucide-react";
import BrandMark from "./BrandMark";
import { client } from "../lib/appwrite";
import "./newsroom.css";

type Story = { title:string; url:string; domain:string; seendate?:string; sourcecountry?:string; language?:string };
const fn = new Functions(client);
const categories = ["Top stories","World","Africa","Nigeria","Politics","Business","Technology","Science","Health","Sports","Entertainment"];
const queries:Record<string,string> = { "Top stories":"world", World:"world", Africa:"africa", Nigeria:"nigeria", Politics:"politics", Business:"business", Technology:"technology", Science:"science", Health:"health", Sports:"sports", Entertainment:"entertainment" };

export default function Newsroom() {
  const [category,setCategory]=useState("Top stories");
  const [stories,setStories]=useState<Story[]>([]);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [search,setSearch]=useState("");
  const [mobileMenu,setMobileMenu]=useState(false);
  async function load(next=category) {
    setBusy(true); setError("");
    try {
      const result=await fn.createExecution({functionId:"postflow-discover-news",body:JSON.stringify({category:queries[next]||"world"}),async:false});
      if(result.status!=="completed") throw new Error("The news service is still starting. Please try again.");
      const data=JSON.parse(result.responseBody||"{}") as {articles?:Story[];error?:string};
      if(result.responseStatusCode>=400) throw new Error(data.error||"News discovery is temporarily unavailable.");
      setStories(data.articles||[]);
    } catch(e) { setError(e instanceof Error?e.message:"Could not load news. Please try again."); setStories([]); }
    finally { setBusy(false); }
  }
  useEffect(()=>{void load("Top stories");},[]);
  const filtered=useMemo(()=>stories.filter(s=>(s.title+" "+s.domain).toLowerCase().includes(search.toLowerCase())),[stories,search]);
  return <div className="newsroom">
    <header className="news-header"><a className="news-brand" href="#top"><BrandMark size={34}/><span>POSTFLOW<span> AI</span></span></a><button className="news-menu" onClick={()=>setMobileMenu(v=>!v)} aria-label="Toggle navigation"><Menu/></button><nav className={mobileMenu?"news-nav open":"news-nav"}><a href="#latest">Latest news</a><a href="#about">About</a><a className="news-admin" href="/PostFlow-Ai/?studio=1">Creator dashboard <ArrowRight size={15}/></a></nav></header>
    <main id="top">
      <section className="news-hero"><div className="news-hero-copy"><span className="news-kicker"><span/> GLOBAL NEWSROOM</span><h1>The world moves.<br/><em>Stay in the flow.</em></h1><p>News from around the world, gathered from published sources and organised by the stories that matter.</p><a href="#latest" className="news-cta">Explore the latest <ArrowRight size={17}/></a></div><div className="news-hero-art"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="globe"><Globe2 size={116} strokeWidth={0.8}/></div><span className="orbit-label label-one">WORLD</span><span className="orbit-label label-two">AFRICA</span><span className="orbit-label label-three">TECH</span></div></section>
      <section className="news-live"><span><Activity size={15}/> NEWS DISCOVERY</span><span>Stories linked to their original publishers</span></section>
      <section id="latest" className="latest-section"><div className="latest-heading"><div><span className="news-kicker">THE NEWSROOM</span><h2>Latest stories</h2><p>Choose a topic to explore reports from across the globe.</p></div><label className="news-search"><Search size={16}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search headlines"/></label></div>
      <div className="news-categories">{categories.map(c=><button key={c} className={category===c?"active":""} onClick={()=>{setCategory(c);void load(c);}}>{c}</button>)}</div>
      {busy?<div className="news-state"><span className="news-spinner"/><b>Gathering the latest reports</b><p>Checking published news sources...</p></div>:error?<div className="news-state"><b>News feed not connected yet</b><p>{error}</p><button onClick={()=>void load()}>Try again</button></div>:filtered.length===0?<div className="news-state"><b>No stories found</b><p>Try another category or search term.</p></div>:<div className="story-grid">{filtered.map((s,i)=><article className="story-card" key={s.url}><div className="story-image"><span>{category.toUpperCase()}</span><Globe2 size={35}/><small>{String(i+1).padStart(2,"0")}</small></div><div className="story-body"><div className="story-meta"><span>{s.domain}</span><span>{s.sourcecountry||"Global"}</span></div><h3>{s.title}</h3><div className="story-foot"><span><Clock3 size={13}/>{s.seendate?s.seendate.replace("T"," ").slice(0,16):"Recently reported"}</span><a href={s.url} target="_blank" rel="noreferrer">Read source <ArrowRight size={14}/></a></div></div></article>)}</div>}
      </section>
      <section className="news-principles" id="about"><div><ShieldCheck size={23}/><h3>Source-led reporting</h3><p>Every discovery links back to its original publisher. Headlines are leads, not a substitute for checking the source.</p></div><div><Sparkles size={23}/><h3>AI-powered newsroom</h3><p>POSTFLOW is being built to turn verified reporting into clear, original articles and matching visuals.</p></div><div><Globe2 size={23}/><h3>A global perspective</h3><p>Explore stories across regions and topics, with room for local perspectives.</p></div></section>
    </main><footer className="news-footer"><a className="news-brand" href="#top"><BrandMark size={25}/><span>POSTFLOW<span> AI</span></span></a><span>Discover. Understand. Stay informed.</span><a href="/PostFlow-Ai/studio">Creator access</a></footer>
  </div>;
}
