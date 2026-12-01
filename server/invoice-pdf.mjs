// Generate from the committed invoice, never from browser-supplied totals.
export async function invoicePdf(invoice,patient,practice){
 const {default:PDFDocument}=await import('pdfkit');
 const doc=new PDFDocument({size:'A4',margin:42,bufferPages:true});const chunks=[];const finished=new Promise((resolve,reject)=>{doc.on('data',c=>chunks.push(c));doc.on('end',()=>resolve(Buffer.concat(chunks)));doc.on('error',reject)});
 const currency=invoice.currency||'ZAR',money=n=>`${currency} ${(n/100).toFixed(2)}`;
 const heading=()=>{doc.fillColor('#087f75').font('Helvetica-Bold').fontSize(23).text('NexHealth');doc.font('Helvetica').fontSize(9).text('care without boundries');doc.moveDown();doc.fillColor('#17343e').font('Helvetica-Bold').fontSize(19).text('INVOICE');doc.font('Helvetica').fontSize(10).text(`Practice: ${practice||'Practice'}`).text(`Patient: ${patient}`).text(`Reference: ${invoice.id}`).text(`Issued: ${(invoice.issuedAt||invoice.history?.[0]?.time||'').slice(0,10)}`).text(`Currency: ${currency}`);doc.moveDown();};heading();
 const lines=invoice.lines||[{description:invoice.description,quantity:1,feeCents:invoice.amountCents,amountCents:invoice.amountCents}];
 for(const [i,l] of lines.entries()){
 const detail=[l.date,l.tariffCode&&`Procedure ${l.tariffCode}`,l.icdCode&&`ICD-10 ${l.icdCode}`,l.materials&&`Materials: ${l.materials}`].filter(Boolean).join(' | ');
 doc.font('Helvetica').fontSize(10);const height=doc.heightOfString(l.description||'',{width:500})+doc.heightOfString(detail,{width:500})+65;if(doc.y+height>750){doc.addPage();doc.fillColor('#087f75').font('Helvetica-Bold').fontSize(12).text('NexHealth | Invoice continued');doc.moveDown()}
 doc.fillColor('#17343e').font('Helvetica-Bold').fontSize(11).text(`${i+1}. ${l.description||'Service'}`);doc.font('Helvetica').fontSize(9).fillColor('#52666e').text(detail);doc.fillColor('#17343e').fontSize(10).text(`Qty: ${l.quantity}    Unit fee: ${money(l.feeCents)}    Discount: ${(l.discountBps||0)/100}%    Total: ${money(l.amountCents)}`);doc.moveDown(.5);doc.moveTo(42,doc.y).lineTo(553,doc.y).strokeColor('#dce6e8').stroke();doc.moveDown(.5);
 }
 if(doc.y>660)doc.addPage();const subtotal=lines.reduce((n,l)=>n+l.quantity*l.feeCents,0);doc.font('Helvetica').fontSize(11).fillColor('#17343e').text(`Subtotal: ${money(subtotal)}`,{align:'right'}).text(`Discount: ${money(subtotal-invoice.amountCents)}`,{align:'right'});doc.font('Helvetica-Bold').fontSize(17).fillColor('#087f75').text(`Invoice total: ${money(invoice.amountCents)}`,{align:'right'});doc.font('Helvetica').fontSize(10).fillColor('#17343e').text(`Recorded payments: ${money(invoice.paidCents||0)}`,{align:'right'}).text(`Balance: ${money(invoice.amountCents-(invoice.paidCents||0))}`,{align:'right'});doc.end();return finished;
}
