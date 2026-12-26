const crcTable=new Uint32Array(256);
for(let i=0;i<256;i++){let c=i;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;crcTable[i]=c>>>0;}
function checksum(a){let c=0xffffffff;for(const x of a)c=crcTable[(c^x)&255]^(c>>>8);return (c^0xffffffff)>>>0;}
export function zipBytes(files){
 const enc=new TextEncoder(),parts=[],index=[];let offset=0,directory=0,count=0;
 for(const [name,text] of Object.entries(files)){
  const n=enc.encode(name),body=enc.encode(String(text)),c=checksum(body);
  const local=new Uint8Array(30+n.length),d=new DataView(local.buffer);
  d.setUint32(0,0x04034b50,true);d.setUint16(4,20,true);d.setUint16(6,0x800,true);d.setUint16(12,33,true);
  d.setUint32(14,c,true);d.setUint32(18,body.length,true);d.setUint32(22,body.length,true);d.setUint16(26,n.length,true);local.set(n,30);
  const central=new Uint8Array(46+n.length),v=new DataView(central.buffer);
  v.setUint32(0,0x02014b50,true);v.setUint16(4,20,true);v.setUint16(6,20,true);v.setUint16(8,0x800,true);v.setUint16(14,33,true);
  v.setUint32(16,c,true);v.setUint32(20,body.length,true);v.setUint32(24,body.length,true);v.setUint16(28,n.length,true);v.setUint32(42,offset,true);central.set(n,46);
  parts.push(local,body);index.push(central);offset+=local.length+body.length;directory+=central.length;count++;
 }
 const end=new Uint8Array(22),e=new DataView(end.buffer);e.setUint32(0,0x06054b50,true);e.setUint16(8,count,true);e.setUint16(10,count,true);e.setUint32(12,directory,true);e.setUint32(16,offset,true);
 return [...parts,...index,end];
}
