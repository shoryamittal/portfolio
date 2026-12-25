import {stripTypeScriptTypes} from 'node:module';
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const logic=stripTypeScriptTypes(readFileSync('core.ts','utf8'),{mode:'strip'});
mkdirSync('../public/relay',{recursive:true});
writeFileSync('../public/relay/index.html',readFileSync('demo.html','utf8').replace('/*CORE*/',()=>logic));
