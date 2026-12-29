function download(blob, filename) {
  const anchor = document.createElement('a');
  anchor.href = URL.createObjectURL(blob);
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(anchor.href), 30000);
}

export function savePdf(data, id) {
  const bytes = Uint8Array.from(atob(data), ch => ch.charCodeAt(0));
  download(new Blob([bytes], {type:'application/pdf'}), id + '.pdf');
}

export async function readPdf(file) {
  if (!file?.size || file.size > 3 * 1024 * 1024) throw Error('Choose a PDF up to 3 MB.');
  if (await file.slice(0,5).text() !== '%PDF-') throw Error('Choose a valid PDF file.');
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(',')[1]);
    reader.onerror = () => reject(Error('Unable to read file.'));
    reader.readAsDataURL(file);
  });
}

export function idCard(profile) {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 680;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#052547';
  ctx.fillRect(0,0,1080,680);
  ctx.fillStyle = '#52ffef';
  ctx.fillRect(0,0,1080,18);
  ctx.font = 'bold 54px sans-serif';
  ctx.fillText('NEXT7GEN',60,110);
  ctx.font = '30px sans-serif';
  ctx.fillText('STUDENT ID CARD',730,107);
  ctx.fillStyle = 'white';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText(profile.fullName,60,256,960);
  ctx.font = '40px monospace';
  ctx.fillText(profile.studentId,60,330,960);
  ctx.font = '36px sans-serif';
  ctx.fillText(profile.course || '',60,430,960);
  ctx.fillText(profile.batch || '',60,500,960);
  ctx.fillStyle = '#52ffef';
  ctx.font = '30px sans-serif';
  ctx.fillText('Next7Gen Institute of Technology   /   9631649865',60,610);
  canvas.toBlob(blob => download(blob, profile.studentId + '.png'));
}
