import qrcode from "qrcode-generator";

const field=(id,value)=>id+String(value.length).padStart(2,"0")+value;
function merchantField(value,limit){
  if(typeof value!=="string")throw Error("invalid");
  const text=value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim().replace(/\s+/g," ").toUpperCase();
  if(!text || text.length>limit || !/^[A-Z0-9 .-]+$/.test(text))throw Error("invalid");
  return text;
}
export function monthlyPix(name,city){
  const account=field("00","br.gov.bcb.pix")+field("01","guilherme.fariasdemiranda@gmail.com");
  const payload=field("00","01")+field("26",account)+field("52","0000")+field("53","986")+
    field("54","19.90")+field("58","BR")+field("59",merchantField(name,25))+
    field("60",merchantField(city,15))+field("62",field("05","***"))+"6304";
  let crc=0xffff;
  for(const char of payload){
    crc^=char.charCodeAt(0)<<8;
    for(let bit=0;bit<8;bit++)crc=((crc<<1)^((crc&0x8000)?0x1021:0))&0xffff;
  }
  const code=payload+crc.toString(16).toUpperCase().padStart(4,"0");
  const qr=qrcode(0,"M");
  qr.addData(code,"Byte");qr.make();
  return {code,image:qr.createDataURL(5,20)};
}
