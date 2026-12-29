import {parseCSV,parsePDFLines,isSliceLayout,parseSlicePages} from './statement.js';
export async function readStatement(file,password,memory){
 if(file.size>10*1024*1024)throw Error('Select a file up to 10 MB.');
 const bytes=await file.arrayBuffer();
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
 if(/\.csv$/i.test(file.name))return {...parseCSV(new TextDecoder().decode(bytes),memory),hash};
 if(!/\.pdf$/i.test(file.name))throw Error('Choose a PDF or CSV statement.');
 const pdfjs=await import('pdfjs-dist');
 const worker=(await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
 pdfjs.GlobalWorkerOptions.workerSrc=worker;
 const task=pdfjs.getDocument({data:bytes,password:password||undefined,isEvalSupported:false,enableXfa:false});
 try{
  const pdf=await task.promise;
  if(pdf.numPages>40)throw Error('PDF has more than 40 pages. Export a shorter statement.');
  const pages=[];
  for(let p=1;p<=pdf.numPages;p++){
   const page=await pdf.getPage(p),content=await page.getTextContent();
   const groups=[];
   for(const item of content.items){if(!item.str||!item.transform)continue;const y=item.transform[5];let g=groups.find(x=>Math.abs(x.y-y)<2);if(!g){g={y,items:[]};groups.push(g);}g.items.push({x:item.transform[4],str:item.str});}
   pages.push(groups.sort((a,b)=>b.y-a.y).map(g=>g.items.sort((a,b)=>a.x-b.x).map(i=>i.str).join(' ').trim()));
  }
  const lines=pages.flat();
  if(!lines.some(x=>x.length>5))throw Error('This appears to be a scanned PDF. Use a text-based statement or CSV export; OCR is not included.');
  return {...(isSliceLayout(pages)?parseSlicePages(pages,memory):parsePDFLines(lines,memory)),hash};
 }catch(e){if(e.name==='PasswordException')throw Error('The PDF password is missing or incorrect. Enter it and try again.');throw e;}
 finally{await task.destroy();}
}
