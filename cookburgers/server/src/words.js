// bad words filter (names, display names, bug reports). Same list in the game (dev/words.js)
const LEET = {'0':'o','1':'i','3':'e','4':'a','5':'s','7':'t','8':'b','9':'g','@':'a','$':'s','!':'i','|':'i','+':'t'};
// found anywhere inside a word
const BAD_IN = ['fuck','fuk','fuq','phuck','shit','sh1t','bitch','biatch','cunt','dick','cock','pussy','penis','vagina','porn','sex','rape','rapist','nazi','hitler','nigg','nigga','niga','faggot','fagot','retard','whore','slut','boob','tits','titty','cum','jizz','dildo','anal','molest','pedo','kys','killyourself','wank','twat','bastard','motherf','asshole','arse','horny','nude','naked','orgasm','blowjob','handjob','testicle','scrotum','semen','spic','chink','kike','tranny','dyke','coon','gook','wetback','beaner','cracker','negro','isis','terrorist'];
// only when it is the whole word
const BAD_WORD = ['ass','fag','hoe','ho','tit','nut','balls','gay','die','kill','damn','hell','crap','piss','poop','pee','fart'];
const OK_WORD = ['class','pass','glass','grass','bass','mass','assist','assassin','sussex','cumin','cucumber','scum','shitake','cocktail','dickens','analyst','analog','titan','title','sextet','essex','therapist','hello','shell','peace','peach','damnation','hellfire','diet','dice','skill','skills','killua','killer','killjoy','nutella','burger'];
function norm(s){ return String(s || '').toLowerCase().split('').map(c => LEET[c] || c).join(''); }
export function badWord(s){
  const n = norm(s), flat = n.replace(/[^a-z]/g, ''), squash = flat.replace(/(.)\1+/g, '$1');
  const words = n.split(/[^a-z]+/).filter(Boolean);
  if (words.some(w => OK_WORD.includes(w)) && words.every(w => OK_WORD.includes(w) || !BAD_IN.some(b => w.includes(b)))) return false;
  if (BAD_IN.some(b => flat.includes(b) || squash.includes(b))) return true;
  if (words.some(w => BAD_WORD.includes(w))) return true;
  return false;
}
