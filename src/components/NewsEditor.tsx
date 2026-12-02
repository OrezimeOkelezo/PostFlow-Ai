import { useEffect, useState } from "react";
import { ID, Query, Storage, TablesDB, Functions } from "appwrite";
import type { Models } from "appwrite";
import { ArrowLeft, ImagePlus, LoaderCircle, Newspaper, Save, Sparkles, Send } from "lucide-react";
import { client } from "../lib/appwrite";

const db = new TablesDB(client);
const storage = new Storage(client);
const functions = new Functions(client);
const DATABASE = "postflow-main";
const TABLE = "news_articles";
const IMAGE_BUCKET = "post-media";
type Article = { title:string; summary:string; content:string; category:string; tags:string[]; seoTitle:string; seoDescription:string; needsReview?:boolean; reviewReason?:string; sourceUrl:string; sourceTitle:string; imageUrl?:string; status?:string; $id?:string };
const blank:Article = { title:"", summary:"", content:"", category:"World", tags:[], seoTitle:"", seoDescription:"", needsReview:false, reviewReason:"", sourceUrl:"", sourceTitle:"", imageUrl:"", status:"draft" };
const categories = ["World","Africa","Nigeria","Politics","Business","Technology","Science","Health","Sports","Entertainment"];

function slugify(value:string) { return value.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,160) || "news-story"; }
function errorText(e:unknown) { return e && typeof e==="object" && "message" in e ? String((e as {message:unknown}).message) : "Something went wrong."; }
function decodeBase64(base64:string) {
  const binary=atob(base64); const bytes=new Uint8Array(binary.length);
  for(let i=0;i<binary.length;i++) bytes[i]=binary.charCodeAt(i);
  return new Blob([bytes],{type:"image/png"});
}

export default function NewsEditor({user}:{user:Models.User<Models.Preferences>}) {
 const [article,setArticle]=useState<Article>(blank);
 const [sourceText,setSourceText]=useState("");
 const [instruction,setInstruction]=useState("");
 const [rows,setRows]=useState<Models.Row[]>([]);
 const [busy,setBusy]=useState("");
 const [notice,setNotice]=useState("");
 const [imagePrompt,setImagePrompt]=useState("");
 const [imageStyle,setImageStyle]=useState("editorial");
 const [imagePreview,setImagePreview]=useState("");
 const [editingId,setEditingId]=useState("");
 const [mode,setMode]=useState<"editor"|"list">("list");
 const [filter,setFilter]=useState("all");
 async function refresh() {
   try { const result=await db.listRows({databaseId:DATABASE,tableId:TABLE,queries:[Query.equal("authorId",user.$id),Query.orderDesc("$createdAt"),Query.limit(100)],ttl:0}); setRows(result.rows); }
   catch(e){setNotice("Could not load your articles: "+errorText(e));}
 }
 useEffect(()=>{void refresh();},[user.$id]);
 function update<K extends keyof Article>(key:K,value:Article[K]) { setArticle(old=>({...old,[key]:value})); }
 async function generateArticle() {
   setBusy("writing"); setNotice("");
   try {
     const result=await functions.createExecution({functionId:"postflow-ai-image",body:JSON.stringify({action:"generate-article",sourceTitle:article.sourceTitle,sourceUrl:article.sourceUrl,sourceText,category:article.category,instruction}),async:false});
     if(result.responseStatusCode>=400) { const p=JSON.parse(result.responseBody||"{}"); throw new Error(p.error||"Article generation failed."); }
     const generated=JSON.parse(result.responseBody) as Partial<Article>;
     setArticle(old=>({...old,...generated,sourceUrl:old.sourceUrl,sourceTitle:old.sourceTitle,status:"draft"}));
     setNotice(generated.needsReview ? "Draft generated, but AI flagged it for extra fact-checking: "+(generated.reviewReason||"") : "Article draft generated. Review every claim and source before publishing.");
   } catch(e){setNotice(errorText(e));}
   finally{setBusy("");}
 }
 async function generateImage() {
   const prompt=imagePrompt.trim() || `Editorial news photograph for an article titled: ${article.title}. Topic: ${article.category}. No words, logos or watermarks.`;
   setBusy("image"); setNotice("");
   try {
     const result=await functions.createExecution({functionId:"postflow-ai-image",body:JSON.stringify({prompt,style:imageStyle,aspectRatio:"landscape"}),async:false});
     if(result.responseStatusCode>=400){const p=JSON.parse(result.responseBody||"{}");throw new Error(p.error||"Image generation failed.");}
     const data=JSON.parse(result.responseBody) as {imageBase64:string};
     if(!data.imageBase64) throw new Error("The image service returned no image.");
     const blob=decodeBase64(data.imageBase64);
     const file=new File([blob],`postflow-news-${Date.now()}.png`,{type:"image/png"});
     const uploaded=await storage.createFile({bucketId:IMAGE_BUCKET,fileId:ID.unique(),file,permissions:["read(\"any\")"]});
     const url=client.config.endpoint.replace(/\/$/,"")+"/storage/buckets/"+IMAGE_BUCKET+"/files/"+uploaded.$id+"/view?project="+client.config.project;
     update("imageUrl",url); setImagePreview(url); setNotice("Featured image generated and saved to Appwrite Storage.");
   } catch(e){setNotice(errorText(e));}
   finally{setBusy("");}
 }
 async function save(status:"draft"|"review"|"published") {
   setBusy("save"); setNotice("");
   try {
     if(!article.title.trim()||!article.summary.trim()||!article.content.trim()||!article.sourceUrl.trim()||!article.sourceTitle.trim()) throw new Error("Complete the headline, summary, article, source headline and source URL first.");
     if(!/^https?:\/\//i.test(article.sourceUrl)) throw new Error("Enter a valid source URL.");
     const now=new Date().toISOString();
     const data={title:article.title.trim(),slug:slugify(article.title)+"-"+(editingId||ID.unique()).slice(0,6),summary:article.summary.trim(),content:article.content.trim(),category:article.category,imageUrl:article.imageUrl||"",sourceUrl:article.sourceUrl,sourceName:article.sourceTitle,status,publishedAt:status==="published"?now:null,createdAt:now,updatedAt:now,authorId:user.$id,tags:article.tags,seoTitle:article.seoTitle||article.title,seoDescription:article.seoDescription||article.summary,aiGenerated:true};
     if(editingId) await db.updateRow({databaseId:DATABASE,tableId:TABLE,rowId:editingId,data});
     else await db.createRow({databaseId:DATABASE,tableId:TABLE,rowId:ID.unique(),data,permissions:["read(\"any\")","update(\"users\")","delete(\"users\")"]});
     setNotice(status==="published"?"Article published to the public newsroom.":status==="review"?"Article saved for editorial review.":"Draft saved.");
     setArticle(blank);setSourceText("");setImagePrompt("");setImagePreview("");setEditingId("");setMode("list");await refresh();
   } catch(e){setNotice(errorText(e));}
   finally{setBusy("");}
 }
 async function edit(row:Models.Row) {
   setEditingId(row.$id);
   setArticle({...blank,...row as unknown as Article,sourceTitle:String(row.sourceName||""),sourceUrl:String(row.sourceUrl||"")});
   setImagePreview(String(row.imageUrl||""));setMode("editor");
 }
 const visible=rows.filter(r=>filter==="all"||r.status===filter);
 return <section className="news-editor">
  <div className="news-editor-heading"><div><span className="eyebrow">POSTFLOW NEWSROOM</span><h1>News articles</h1><p>Create source-led global news stories with AI writing and image tools.</p></div><button className="primary-button" onClick={()=>{setArticle(blank);setEditingId("");setMode("editor");}}><Newspaper size={16}/> Create article</button></div>
  {notice&&<div className="notice notice-info">{notice}</div>}
  {mode==="list"?<>
   <div className="news-editor-toolbar"><div className="auth-switch"><button className={filter==="all"?"active":""} onClick={()=>setFilter("all")}>All ({rows.length})</button><button className={filter==="draft"?"active":""} onClick={()=>setFilter("draft")}>Drafts</button><button className={filter==="review"?"active":""} onClick={()=>setFilter("review")}>Review</button><button className={filter==="published"?"active":""} onClick={()=>setFilter("published")}>Published</button></div></div>
   <div className="news-article-list">{visible.map(row=><article className="news-article-row" key={row.$id}><div><span className="eyebrow">{String(row.category||"News")} · {String(row.status||"draft")}</span><h3>{String(row.title||"Untitled article")}</h3><p>{String(row.summary||"")}</p></div><button className="secondary-button" onClick={()=>void edit(row)}>Edit article</button></article>)}{visible.length===0&&<div className="empty-activity"><b>No articles here yet</b><p>Create your first source-led article with the AI newsroom tools.</p></div>}</div>
  </>:<>
   <button className="text-button" onClick={()=>setMode("list")}><ArrowLeft size={15}/> Back to articles</button>
   <div className="news-editor-grid">
    <div className="panel news-editor-panel"><span className="eyebrow">STEP 1 · SOURCE MATERIAL</span><h2>Start with a source</h2>
     <label>Original source headline<input value={article.sourceTitle} onChange={e=>update("sourceTitle",e.target.value)} placeholder="Headline from the publisher"/></label>
     <label>Original source URL<input type="url" value={article.sourceUrl} onChange={e=>update("sourceUrl",e.target.value)} placeholder="https://publisher.com/story"/></label>
     <label>Source reporting / verified notes<textarea rows={8} value={sourceText} onChange={e=>setSourceText(e.target.value)} placeholder="Paste your notes or a factual summary of the source reporting. Do not paste entire copyrighted articles."/></label>
     <label>Category<select value={article.category} onChange={e=>update("category",e.target.value)}>{categories.map(c=><option key={c}>{c}</option>)}</select></label>
     <label>Editor instructions (optional)<textarea rows={3} value={instruction} onChange={e=>setInstruction(e.target.value)} placeholder="For example: focus on the impact for African readers."/></label>
     <button className="primary-button" onClick={()=>void generateArticle()} disabled={!!busy}><Sparkles size={16}/>{busy==="writing"?"Generating article...":"Generate article with AI"}</button>
    </div>
    <div className="panel news-editor-panel"><span className="eyebrow">STEP 2 · EDIT YOUR STORY</span><h2>Article draft</h2>
     <label>Headline<input value={article.title} onChange={e=>update("title",e.target.value)} placeholder="Your article headline"/></label>
     <label>Summary<textarea rows={3} value={article.summary} onChange={e=>update("summary",e.target.value)} placeholder="A concise article summary"/></label>
     <label>Article body<textarea rows={15} value={article.content} onChange={e=>update("content",e.target.value)} placeholder="Your article will appear here. You can edit it before saving."/></label>
     <label>Tags (comma-separated)<input value={article.tags.join(", ")} onChange={e=>update("tags",e.target.value.split(",").map(x=>x.trim()).filter(Boolean).slice(0,10))} placeholder="global news, policy, technology"/></label>
     <label>SEO description<textarea rows={2} value={article.seoDescription} onChange={e=>update("seoDescription",e.target.value)}/></label>
    </div>
    <div className="panel news-editor-panel news-image-panel"><span className="eyebrow">STEP 3 · AI VISUALS</span><h2>Featured image</h2>
     <label>Image direction<textarea rows={3} value={imagePrompt} onChange={e=>setImagePrompt(e.target.value)} placeholder="Describe the editorial image. Leave blank to create one based on your headline."/></label>
     <label>Visual style<select value={imageStyle} onChange={e=>setImageStyle(e.target.value)}><option value="editorial">Editorial photography</option><option value="photorealistic">Photorealistic</option><option value="illustration">Illustration</option><option value="3d">3D</option><option value="minimal">Minimal</option><option value="watercolor">Watercolor</option></select></label>
     <button className="secondary-button" onClick={()=>void generateImage()} disabled={!!busy}><ImagePlus size={16}/>{busy==="image"?"Generating image...":"Generate featured image"}</button>
     {imagePreview&&<img className="news-image-preview" src={imagePreview} alt="Generated article visual"/>}
     <div className="news-editor-actions"><button className="secondary-button" onClick={()=>void save("draft")} disabled={!!busy}><Save size={15}/> Save draft</button><button className="secondary-button" onClick={()=>void save("review")} disabled={!!busy}>Send to review</button><button className="primary-button" onClick={()=>void save("published")} disabled={!!busy}><Send size={15}/> Publish article</button></div>
    </div>
   </div>
  </>}
  {busy&&<div className="news-busy"><LoaderCircle className="spin" size={17}/> Working on your newsroom request...</div>}
 </section>;
}
