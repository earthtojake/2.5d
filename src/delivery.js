// Scene requests are bound to an origin. Each tab uses a fresh, non-exportable
// private key. Block paths are authenticated so responses cannot be swapped.
const curve={name:'ECDH',namedCurve:'P-256'}
const aes={name:'AES-GCM',length:256}
export async function identity(){
  const pair=await crypto.subtle.generateKey(curve,false,['deriveKey'])
  const bytes=await crypto.subtle.exportKey('raw',pair.publicKey)
  return {bytes,privateKey:pair.privateKey}
}

export async function agree(key,other,usage){
  const peer=await crypto.subtle.importKey('raw',other,curve,false,[])
  return crypto.subtle.deriveKey({name:'ECDH',public:peer},key,aes,false,[usage])
}

export function context(path,iv){
  return {name:'AES-GCM',iv,additionalData:new TextEncoder().encode(path)}
}

// The assembled scene is kept in IndexedDB after the first successful load,
// so a returning visitor renders it from disk instead of downloading the
// encrypted blocks again. The content hash in every block path is the key, so
// a new release never reuses old data.
const STORE='scene'
let database

function cache(){
  if(database!==undefined)return database
  if(typeof indexedDB==='undefined')return database=null
  database=new Promise((resolve,reject)=>{
    const request=indexedDB.open('2.5d',1)
    request.onupgradeneeded=()=>request.result.createObjectStore(STORE)
    request.onsuccess=()=>resolve(request.result)
    request.onerror=()=>reject(request.error)
  }).catch(()=>null)
  return database
}

function cacheKey(parts){
  const match=parts.length&&/\/scene\/([0-9a-f]{16})-\d+$/.exec(parts[0].url)
  return match?match[1]+'-'+parts.reduce((sum,p)=>sum+p.length,0):null
}

async function readCache(key,size){
  const db=await cache()
  if(!db)return null
  try{
    const blob=await new Promise((resolve,reject)=>{
      const request=db.transaction(STORE).objectStore(STORE).get(key)
      request.onsuccess=()=>resolve(request.result)
      request.onerror=()=>reject(request.error)
    })
    if(blob instanceof Blob&&blob.size===size)return await blob.arrayBuffer()
  }catch{}
  return null
}

async function writeCache(key,file){
  const db=await cache()
  if(!db)return
  try{
    await new Promise((resolve,reject)=>{
      const tx=db.transaction(STORE,'readwrite')
      tx.objectStore(STORE).clear()
      tx.objectStore(STORE).put(new Blob([file]),key)
      tx.oncomplete=resolve
      tx.onerror=()=>reject(tx.error)
      tx.onabort=()=>reject(tx.error)
    })
    navigator.storage?.persist?.().catch(()=>{})
  }catch{}
}

export async function loadPack(parts,progress){
  const size=parts.reduce((sum,p)=>sum+p.length,0)
  const key=cacheKey(parts)
  if(key){
    const cached=await readCache(key,size)
    if(cached){
      progress(.71)
      return cached
    }
  }
  const file=new ArrayBuffer(size)
  const tab=__EDGE__?await identity():null
  let read=0,next=0
  async function load(){
    while(next<parts.length){
      const {url,offset,length}=parts[next++]
      const path=new URL(url,location.href)
      const response=await fetch(path,tab?{method:'POST',body:tab.bytes,cache:'no-store'}:{})
      if(!response.ok)throw new Error('Scene resource unavailable')
      let data=new Uint8Array(await response.arrayBuffer())
      if(tab){
        const key=await agree(tab.privateKey,data.subarray(0,65),'decrypt')
        const open=context(path.pathname,data.subarray(65,77))
        data=new Uint8Array(await crypto.subtle.decrypt(open,key,data.subarray(77)))
      }
      if(data.length!==length)throw new Error('Incomplete scene resource')
      new Uint8Array(file,offset,length).set(data)
      read+=length
      progress(.71*read/file.byteLength)
    }
  }
  await Promise.all([load(),load(),load()])
  if(key)await writeCache(key,file)
  return file
}
