// Assemble editable source packs before validating the static production output.
const {spawnSync}=require('node:child_process');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
for(const script of ['build-polities.py','build-history.py','build-review-report.py']){
 const result=spawnSync('python3',[path.join(__dirname,script)],{cwd:root,stdio:'inherit',env:{...process.env,PYTHONUTF8:'1'}});
 if(result.error){console.error('Python 3 is required to assemble history sources:',result.error.message);process.exit(1);}
 if(result.status!==0)process.exit(result.status||1);
}
const check=spawnSync(process.execPath,[path.join(__dirname,'validate-history.cjs')],{cwd:root,stdio:'inherit'});
process.exit(check.status||0);
