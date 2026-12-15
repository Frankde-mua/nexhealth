import {createCipheriv,createDecipheriv,randomBytes} from 'node:crypto';
import {createReadStream,createWriteStream} from 'node:fs';
import {open,stat,unlink} from 'node:fs/promises';
import {pipeline} from 'node:stream/promises';
import {Writable} from 'node:stream';
const magic=Buffer.from('NXHBK001');
export function backupKey(value){if(!/^[a-fA-F0-9]{64}$/.test(value||''))throw Error('BACKUP_KEY must be 64 hexadecimal characters');return Buffer.from(value,'hex')}
export async function encryptBackup(source,destination,key){const nonce=randomBytes(12),header=Buffer.concat([magic,nonce]);const cipher=createCipheriv('aes-256-gcm',key,nonce);cipher.setAAD(header);const f=await open(destination,'wx',0o600);try{await f.writeFile(header);await pipeline(source,cipher,createWriteStream(destination,{flags:"r+",start:header.length}));await f.write(cipher.getAuthTag(),0,16,(await f.stat()).size);await f.sync()}catch(e){await f.close();await unlink(destination);throw e}finally{await f.close().catch(()=>{})}}
export async function decryptBackup(source,key,destination){const f=await open(source,'r');try{const size=(await f.stat()).size;if(size<=36)throw Error('Invalid backup');const header=Buffer.alloc(20),tag=Buffer.alloc(16);await f.read(header,0,20,0);await f.read(tag,0,16,size-16);if(!header.subarray(0,8).equals(magic))throw Error('Invalid backup format');const cipher=createDecipheriv('aes-256-gcm',key,header.subarray(8));cipher.setAAD(header);cipher.setAuthTag(tag);await pipeline(createReadStream(source,{start:20,end:size-17}),cipher,destination)}finally{await f.close()}}
export async function verifyBackup(source,key){await decryptBackup(source,key,new Writable({write(_chunk,_encoding,cb){cb()}}));return (await stat(source)).size}
