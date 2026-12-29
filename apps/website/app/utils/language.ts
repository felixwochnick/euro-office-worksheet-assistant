// The start page is German; visitors with another language go to theirs. A static host cannot decide that, and once the
// page is shown it is too late (German pictures and links would stay). So a script in the head of the German start
// page looks at the browser's languages, before anything is drawn. A choice in the menu counts more.
const KEY = 'worksheet-assistant.language'

export function rememberLanguage(code: string) {
  try {
    localStorage.setItem(KEY, code)
  } catch { /* storage is blocked: the browser's language decides again next time */ }
}

export function languageScript(base: string, codes: string[]): string {
  return `(function(){try{
var codes=${JSON.stringify(codes)},code=null;
if(/bot|crawl|spider/i.test(navigator.userAgent))return;
try{code=localStorage.getItem(${JSON.stringify(KEY)})}catch(e){}
(navigator.languages||[navigator.language]).forEach(function(l){l=l.slice(0,2).toLowerCase();if(!code&&codes.indexOf(l)>=0)code=l});
if(code!=='de'&&codes.indexOf(code)>=0)location.replace(${JSON.stringify(base)}+code+'/'+location.search+location.hash);
}catch(e){}})()`
}
