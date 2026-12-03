const couponDeadline=Date.parse("2027-01-01T00:00:00-03:00");
const currentGrants="FROM plan_grants g LEFT JOIN plan_revocations r ON r.member_id=g.member_id WHERE g.rowid>COALESCE(r.last_grant,0)";
export function plans(db,mode="disabled"){
  return {
    async status(id){
      const row=await db.prepare("SELECT MAX(g.expires_at) AS until "+currentGrants+" AND g.member_id=?").bind(id).first();
      const paid=await db.prepare("SELECT max(p.ends) AS until FROM billing_payments p JOIN subscriptions s ON s.ref=p.ref WHERE s.member=? AND s.mode=? AND p.state='approved' AND p.starts<=?").bind(id,mode,Date.now()).first();
      const until=Math.max(row.until||0,paid?.until||0);return {until,active:until>Date.now()};
    },
    async list(){
      return (await db.prepare("SELECT m.email,g.kind,g.granted_at AS at,g.expires_at AS until FROM plan_grants g JOIN members m ON m.id=g.member_id ORDER BY g.granted_at DESC LIMIT 200").all()).results;
    },
    async active(){
      const query=`WITH grants AS (
        SELECT g.rowid AS version,g.*,lag(g.expires_at) OVER(PARTITION BY g.member_id ORDER BY g.rowid) AS previous ${currentGrants}
      ), periods AS (
        SELECT *,sum(CASE WHEN previous IS NULL OR previous<granted_at THEN 1 ELSE 0 END)
          OVER(PARTITION BY member_id ORDER BY version) AS period FROM grants
      ), ranked AS (
        SELECT *,first_value(kind) OVER(PARTITION BY member_id,period ORDER BY version) AS origin,
          row_number() OVER(PARTITION BY member_id ORDER BY version DESC) AS latest FROM periods
      ) SELECT m.email,m.id,a.origin,a.kind,a.version,a.expires_at AS until FROM ranked a
        JOIN members m ON m.id=a.member_id WHERE latest=1 AND a.expires_at>? ORDER BY until,email`;
      return (await db.prepare(query).bind(Date.now()).all()).results;
    },
    async manage(user,data){
      const now=Date.now(),{member,version,operation}=data||{};
      if(typeof member!=="string" || !Number.isSafeInteger(version) || !["renew","revoke"].includes(operation))return {error:"invalid"};
      const latest="SELECT g.rowid AS version,g.expires_at "+currentGrants+" AND g.member_id=? ORDER BY g.rowid DESC LIMIT 1";
      const sql=operation==="renew"?
        `INSERT INTO plan_grants(reference,member_id,kind,granted_by,granted_at,expires_at)
         SELECT ?,?,'gift',?,?,expires_at+2592000000 FROM (${latest}) WHERE version=? AND expires_at>?`:
        `INSERT INTO plan_revocations(member_id,last_grant,revoked_by,revoked_at)
         SELECT ?,version,?,? FROM (${latest}) WHERE version=? AND expires_at>?
         ON CONFLICT(member_id) DO UPDATE SET last_grant=excluded.last_grant,revoked_by=excluded.revoked_by,revoked_at=excluded.revoked_at`;
      const args=[member,user.id,now,member,version,now];
      if(operation==="renew")args.unshift("renew:"+version);
      const result=await db.prepare(sql).bind(...args).run();
      return result.meta.changes?{ok:true}:{error:"changed"};
    },
    async grant(user,data,coupon){
      let member=user, kind="coupon", reference="coupon:BELLE0K:"+user.id;
      if(coupon){
        if(String(data?.code||"").trim().toUpperCase()!=="BELLE0K")return {error:"coupon"};
        if(Date.now()>=couponDeadline)return {error:"coupon-expired"};
      }else{
        kind=data?.kind;
        if(!["pix","gift"].includes(kind))return {error:"kind"};
        const ref=String(data.reference||"").trim();
        if(kind==="pix"?!/^E[A-Z0-9]{31}$/i.test(ref):!/^([a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12})$/i.test(ref))return {error:"reference"};
        reference=kind+":"+ref.toUpperCase();
        member=await db.prepare("SELECT id FROM members WHERE email=? AND confirmed_at IS NOT NULL").bind(String(data.email||"").trim().toLowerCase()).first();
        if(!member)return {error:"member"};
      }
      const now=Date.now();
      // A single write serializes renewals. A receipt or coupon can never add the same days twice.
      const write=await db.prepare(`INSERT INTO plan_grants(reference,member_id,kind,granted_by,granted_at,expires_at)
        SELECT ?,?,?,?,?,MAX(?,COALESCE(MAX(g.expires_at),0))+2592000000 ${currentGrants} AND g.member_id=?
        ON CONFLICT(reference) DO NOTHING`).bind(reference,member.id,kind,user.id,now,now,member.id).run();
      if(!write.meta.changes)return {error:coupon?"used":"duplicate"};
      return this.status(member.id);
    }
  };
}
