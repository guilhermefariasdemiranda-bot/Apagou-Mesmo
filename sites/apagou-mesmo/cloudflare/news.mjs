import {SaxesParser} from "saxes";

const sources=[
  ["ars","Ars Technica","tech","https://feeds.arstechnica.com/arstechnica/index"],
  ["google","Google AI","tech","https://blog.google/technology/ai/rss/"],
  ["aws","AWS Big Data","data","https://aws.amazon.com/blogs/big-data/feed/"],
  ["github","GitHub Changelog","software","https://github.blog/changelog/feed/"]
];
async function headlines(url){
  const response=await fetch(url,{signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw Error("Feed unavailable");
  const reader=response.body.getReader(),decoder=new TextDecoder(),parser=new SaxesParser();
  let depth=0,item=null,root=0,key="",bytes=0;
  const items=[];
  parser.on("opentag",tag=>{
    depth++;
    if(tag.name==="item"){item={title:"",link:"",pubDate:"",image:""};root=depth;}
    else if(item && (tag.name==="media:thumbnail" || tag.name==="media:content" || (tag.name==="enclosure" && tag.attributes.type?.startsWith("image/")))){
      const src=tag.attributes.url;
      if(typeof src==="string" && src.startsWith("https://") && !item.image)item.image=src;
    }
    else if(item && depth===root+1)key=["description","content:encoded"].includes(tag.name)?"content":Object.hasOwn(item,tag.name)?tag.name:"";
  });
  const append=text=>{
    if(!item||!key)return;
    if(key==="content"){
      if(!item.image){
        const candidate=text.match(/<img\b[^>]*?\ssrc=["'](https:\/\/[^"'\s]+)["']/i)?.[1];
        if(candidate && !/pixel|tracking|gravatar/i.test(candidate))item.image=candidate.replaceAll("&amp;","&");
      }
    }else if(item[key].length<4096)item[key]+=text;
  };
  parser.on("text",append);parser.on("cdata",append);
  parser.on("closetag",tag=>{
    if(item && tag.name==="item" && depth===root){
      const at=Date.parse(item.pubDate),link=item.link.trim(),title=item.title.trim();
      if(title && Number.isFinite(at) && link.startsWith("https://") && !items.some(x=>x.link===link))items.push({title,link,at,image:item.image});
      item=null;
    }
    if(depth===root+1)key="";
    depth--;
  });
  try{
    while(items.length<6 && bytes<1800000){
      const {value,done}=await reader.read();if(done){parser.write(decoder.decode()).close();break;}
      bytes+=value.length;parser.write(decoder.decode(value,{stream:true}));
    }
  }finally{await reader.cancel();}
  if(!items.length)throw Error("Empty feed");
  return items.slice(0,6);
}
export async function refreshNews(store){
  const results=await Promise.allSettled(sources.map(async ([id,name,category,url])=>{
    const items=await headlines(url);
    const previous=await store.get("news/"+id,{type:"json"});
    for(const item of items){
      item.pt=previous?.items.find(x=>x.link===item.link && x.title===item.title)?.pt;
      if(item.pt)continue;
      try{
        const endpoint=new URL("https://api.mymemory.translated.net/get");
        endpoint.search=new URLSearchParams({q:item.title,langpair:"en|pt-BR"});
        const response=await fetch(endpoint,{signal:AbortSignal.timeout(6500)});
        if(!response.ok)continue;
        const translation=await response.json();
        if(Number(translation.responseStatus)===200 && !translation.quotaFinished && translation.responseData?.translatedText)item.pt=translation.responseData.translatedText;
      }catch{/* Keep the source headline if the translator is unavailable. */}
    }
    await store.setJSON("news/"+id,{name,category,checked:Date.now(),items});
  }));
  if(results.every(r=>r.status==="rejected"))throw Error("News sources unavailable");
}
export async function newsEdition(store){
  const feeds=await Promise.all(sources.map(([id])=>store.get("news/"+id,{type:"json"})));
  return {feeds:feeds.filter(Boolean)};
}
