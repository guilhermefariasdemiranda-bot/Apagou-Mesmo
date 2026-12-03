export function dataStore(db){
  async function getWithMetadata(key){
    const row=await db.prepare("SELECT * FROM workspace WHERE blob_key=?").bind(key).first();
    return row?{data:JSON.parse(row.data_json),metadata:JSON.parse(row.metadata_json),etag:row.etag}:null;
  }
  return {
    getWithMetadata,
    async get(key){return (await getWithMetadata(key))?.data??null;},
    async getMetadata(key){const row=await db.prepare("SELECT metadata_json FROM workspace WHERE blob_key=?").bind(key).first();return row?{metadata:JSON.parse(row.metadata_json)}:null;},
    async setJSON(key,data,options={}){
      const values=[key,JSON.stringify(data),JSON.stringify(options.metadata||{}),crypto.randomUUID()];
      let query;
      if(options.onlyIfMatch){
        query=db.prepare("UPDATE workspace SET data_json=?,metadata_json=?,etag=? WHERE blob_key=? AND etag=?").bind(values[1],values[2],values[3],key,options.onlyIfMatch);
      }else{
        const clause=options.onlyIfNew?" DO NOTHING":" DO UPDATE SET data_json=excluded.data_json,metadata_json=excluded.metadata_json,etag=excluded.etag";
        query=db.prepare("INSERT INTO workspace(blob_key,data_json,metadata_json,etag) VALUES(?,?,?,?) ON CONFLICT(blob_key)"+clause).bind(...values);
      }
      return {modified:(await query.run()).meta.changes===1};
    },
    async *list({prefix}){
      let cursor="";
      for(;;){
        const {results}=await db.prepare("SELECT blob_key AS key FROM workspace WHERE blob_key LIKE ? AND blob_key>? ORDER BY blob_key LIMIT 100").bind(prefix+"%",cursor).all();
        yield {blobs:results};
        if(results.length<100)return;
        cursor=results.at(-1).key;
      }
    }
  };
}
