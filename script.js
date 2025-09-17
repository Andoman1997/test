const CONFIG = {
  AVATARS: {
    OTHER: makeAvatarDataURI('О','#6c8eff'),
    USER: makeAvatarDataURI('Я','#2ecc71')
  },
  TIMING: {
    MESSAGE_DELAY: 3000,
    RESPONSE_DELAY: 1500,
    UPDATE_INTERVAL: 60000
  },
  UI: {
    MAX_TEXTAREA_HEIGHT: 95,
    MIN_TEXTAREA_HEIGHT: 65
  }
};

document.getElementById('headerAvatar').src = CONFIG.AVATARS.OTHER;
document.querySelector('.input-avatar').src = CONFIG.AVATARS.USER;

function makeAvatarDataURI(letter, bg){
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="64" height="64">
      <rect width="100%" height="100%" fill="${bg || '#999'}" rx="8"/>
      <text x="50%" y="52%" font-size="30" text-anchor="middle" fill="#fff" font-family="Arial, Helvetica, sans-serif" dy=".3em">
        ${letter || '?'}
      </text>
    </svg>
  `;
  return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg);
}

function formatTimestamp(ts){
  const d = (ts ? new Date(ts) : new Date());
  const now = new Date();
  const diffMs = now - d;
  const diffMins = Math.floor(diffMs / (1000 * 60));
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  
  const hh = String(d.getHours()).padStart(2,'0');
  const mm = String(d.getMinutes()).padStart(2,'0');
  
  if(d.toDateString() === now.toDateString()){
    if(diffMins < 1) return 'только что';
    if(diffMins < 60) return `${diffMins} минут назад`;
    if(diffHours < 24) return `${hh}:${mm}`;
  }
  
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  if(d.toDateString() === yesterday.toDateString()){
    return `вчера в ${hh}:${mm}`;
  }
  
  if(diffDays < 7) {
    return `${diffDays} дней назад`;
  }
  
  const dd = String(d.getDate()).padStart(2,'0');
  const mmn = String(d.getMonth()+1).padStart(2,'0');
  const yyyy = d.getFullYear();
  return `${dd}.${mmn}.${yyyy}`;
}

function sanitizeHTML(html){
  const template = document.createElement('template');
  template.innerHTML = html;
  template.content.querySelectorAll('script,style').forEach(n=>n.remove());

  const allowed = new Set(['A','B','I','EM','STRONG','U','BR','P','IMG','SPAN','DIV']);
  const walker = document.createTreeWalker(template.content, NodeFilter.SHOW_ELEMENT, null, false);
  const nodes = [];
  while(walker.nextNode()) nodes.push(walker.currentNode);

  nodes.forEach(node=>{
    if(!allowed.has(node.tagName)){
      const parent = node.parentNode;
      while(node.firstChild) parent.insertBefore(node.firstChild, node);
      parent.removeChild(node);
    } else {
      const attrs = Array.from(node.attributes || []);
      attrs.forEach(a=>{
        const name = a.name.toLowerCase();
        if(node.tagName === 'A'){
          if(!['href','target','rel'].includes(name)) node.removeAttribute(a.name);
          else {
            if((node.getAttribute('href')||'').trim().toLowerCase().startsWith('javascript:')) node.removeAttribute('href');
          }
        } else if(node.tagName === 'IMG'){
          if(!['src','alt','width','height'].includes(name)) node.removeAttribute(a.name);
        } else {
          node.removeAttribute(a.name);
        }
      });
    }
  });

  return template.innerHTML;
}

function parseServerHtml(html){
  const tmp = document.createElement('template');
  tmp.innerHTML = html.trim();

  let msgNode = tmp.content.querySelector('.message') || tmp.content.firstElementChild;
  let innerHtml = '';
  let timeText = '';
  let isUser = false;

  if(msgNode){
    const timeEl = msgNode.querySelector('.message-time');
    if(timeEl){
      timeText = timeEl.textContent.trim();
      timeEl.remove();
    }
    isUser = msgNode.classList.contains('user') || msgNode.classList.contains('mine') || /user/i.test(msgNode.className);
    innerHtml = msgNode.innerHTML;
  } else {
    innerHtml = tmp.innerHTML;
  }

  const safe = sanitizeHTML(innerHtml || '');
  return {
    html: safe,
    timeRaw: timeText,
    isUser: !!isUser
  };
}

const messagesContainer = document.getElementById('chatMessages');

function appendMessage({html, timeRaw, isUser=false, fromAvatar=null, markNew=true, useRawTime=false}){
  const row = document.createElement('div');
  row.className = 'msg-row ' + (isUser ? 'user' : 'other');

  const avatar = document.createElement('img');
  avatar.className = 'msg-avatar';
  avatar.src = fromAvatar || (isUser ? CONFIG.AVATARS.USER : CONFIG.AVATARS.OTHER);
  avatar.alt = isUser ? 'you' : 'other';

  const bubble = document.createElement('div');
  bubble.className = 'bubble';
  const content = document.createElement('div');
  content.className = 'content';
  content.innerHTML = html || '';

  const meta = document.createElement('div');
  meta.className = 'meta';
  
  if(useRawTime && timeRaw) {
    meta.textContent = timeRaw;
  } else {
    let ts = null;
    if(timeRaw){
      const re = /(\d{1,2}:\d{2})(?:\s*•\s*(\d{1,2}\.\d{1,2}\.\d{4}))?/;
      const m = timeRaw.match(re);
      if(m){
        const hhmm = m[1];
        const datePart = m[2];
        if(datePart){
          const [dd,mm,yyyy] = datePart.split('.');
          ts = new Date(`${yyyy}-${mm}-${dd}T${hhmm}:00`);
        } else {
          const today = new Date();
          const [hh,mm]= hhmm.split(':');
          ts = new Date(today.getFullYear(), today.getMonth(), today.getDate(), Number(hh), Number(mm));
        }
      }
    }
    if(!ts) ts = new Date();
    
    meta.dataset.timestamp = ts.toISOString();
    meta.textContent = formatTimestamp(ts);
  }

  if(isUser) {
    bubble.appendChild(avatar);
    bubble.appendChild(content);
    bubble.appendChild(meta);
    row.appendChild(bubble);
  } else {
    bubble.appendChild(content);
    bubble.appendChild(meta);
    row.appendChild(avatar);
    row.appendChild(bubble);
  }

  if(markNew){
    bubble.classList.add('new');
    setTimeout(()=> bubble.classList.remove('new'), 50);
    setTimeout(()=>{}, 2050);
  }

  messagesContainer.appendChild(row);
  messagesContainer.scrollTo({
    top: messagesContainer.scrollHeight,
    behavior: 'smooth'
  });
}

function updateMessageTimes() {
  const messages = document.querySelectorAll('.msg-row .meta');
  messages.forEach(meta => {
    const messageTime = meta.dataset.timestamp ? new Date(meta.dataset.timestamp) : new Date();
    const now = new Date();
    const diffMs = now - messageTime;
    const diffMins = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    
    let timeText;
    if(diffMins < 1) {
      timeText = 'только что';
    } else if(diffMins < 60) {
      timeText = `${diffMins} ${diffMins === 1 ? 'минуту' : diffMins < 5 ? 'минуты' : 'минут'} назад`;
    } else if(diffHours < 24) {
      const hh = String(messageTime.getHours()).padStart(2,'0');
      const mm = String(messageTime.getMinutes()).padStart(2,'0');
      timeText = `${hh}:${mm}`;
    } else {
      const hh = String(messageTime.getHours()).padStart(2,'0');
      const mm = String(messageTime.getMinutes()).padStart(2,'0');
      timeText = `вчера в ${hh}:${mm}`;
    }
    
    meta.textContent = timeText;
  });
}

setInterval(updateMessageTimes, CONFIG.TIMING.UPDATE_INTERVAL);

const mockServerMessages = [
  `<div class="message other"><div>Привет! Как дела? Давно не общались 😊</div><div class="message-time">вчера в 20:55</div></div>`,
  `<div class="message other"><div>Слушай, а ты не знаешь, где можно купить хорошие наушники? Мои сломались на прошлой неделе</div><div class="message-time">вчера в 21:15</div></div>`,
  `<div class="message other"><div>Кстати, видел новости про погоду? Говорят, завтра будет дождь 🌧️</div><div class="message-time"></div></div>`,
  `<div class="message other"><div>А ты смотрел новый фильм на Netflix? Очень рекомендую!</div><div class="message-time"></div></div>`,
  `<div class="message other"><div>Извини, что так много сообщений подряд 😅 Просто соскучился по общению</div><div class="message-time"></div></div>`
];

const initialMessages = mockServerMessages.slice(0, 2);
const remainingMessages = mockServerMessages.slice(2);

class MockWebSocket {
  constructor(){
    this.onmessage = null;
    this._i = 0;
    this._start();
  }
  _start(){
    this._timer = setInterval(()=> {
      if(this._i < remainingMessages.length){
        this._emit(remainingMessages[this._i]);
        this._i++;
      }
    }, CONFIG.TIMING.MESSAGE_DELAY);
  }
  _emit(html){
    if(typeof this.onmessage === 'function'){
      this.onmessage({ data: html });
    }
  }
  send(msg){
    setTimeout(()=> {
      const escaped = String(msg).replace(/</g,'&lt;').replace(/>/g,'&gt;');
      const responses = [
        `Понял тебя: "${escaped}" 👍`,
        `Интересно! А что ты думаешь по поводу "${escaped}"?`,
        `Согласен с тобой насчет "${escaped}" 😊`,
        `Хм, "${escaped}" - это хорошая мысль!`,
        `Да, "${escaped}" звучит разумно 🤔`,
        `Спасибо за сообщение! "${escaped}" - это важно знать`
      ];
      const randomResponse = responses[Math.floor(Math.random() * responses.length)];
      const html = `<div class="message other"><div>${randomResponse}</div><div class="message-time">только что</div></div>`;
      if(typeof this.onmessage === 'function'){
        this.onmessage({ data: html });
      }
    }, CONFIG.TIMING.RESPONSE_DELAY);
  }
  close(){
    clearInterval(this._timer);
  }
}

const socket = new MockWebSocket();
socket.onmessage = (ev) => {
  const parsed = parseServerHtml(ev.data);
  appendMessage({ html: parsed.html, timeRaw: null, isUser: parsed.isUser, fromAvatar: CONFIG.AVATARS.OTHER, useRawTime: false });
  
  setTimeout(() => {
    messagesContainer.scrollTo({
      top: messagesContainer.scrollHeight,
      behavior: 'smooth'
    });
  }, 100);
};

initialMessages.forEach((h, idx) => {
  const parsed = parseServerHtml(h);
  appendMessage({ html: parsed.html, timeRaw: parsed.timeRaw, isUser: parsed.isUser, fromAvatar: CONFIG.AVATARS.OTHER, markNew: false, useRawTime: true });
});

const input = document.getElementById('messageInput');
const sendBtn = document.getElementById('sendBtn');

function sendMessage(){
  const text = input.value.trim();
  if(!text) return;
  
  const userHtml = `<div class="message user"><div>${text.replace(/\n/g,'<br/>')}</div><div class="message-time">${formatTimestamp(new Date())}</div></div>`;
  const parsed = parseServerHtml(userHtml);
  appendMessage({ html: parsed.html, timeRaw: parsed.timeRaw, isUser: true, fromAvatar: CONFIG.AVATARS.USER, markNew: true });

  socket.send(text);

  input.value = '';
  input.style.height = '';
}

input.addEventListener('keydown', (e) => {
  if(e.key === 'Enter' && !e.shiftKey){
    e.preventDefault();
    sendMessage();
  }
});

sendBtn.addEventListener('click', sendMessage);

input.addEventListener('input', () => {
  input.style.height = CONFIG.UI.MIN_TEXTAREA_HEIGHT + 'px';
  
  const newHeight = input.scrollHeight;
  
  if (newHeight <= CONFIG.UI.MAX_TEXTAREA_HEIGHT) {
    input.style.height = newHeight + 'px';
  } else {
    input.style.height = CONFIG.UI.MAX_TEXTAREA_HEIGHT + 'px';
  }
  
  input.style.overflowY = input.scrollHeight > CONFIG.UI.MAX_TEXTAREA_HEIGHT ? 'auto' : 'hidden';
});

document.getElementById('closeBtn').addEventListener('click', ()=> {
  document.querySelector('.chat-popup').remove();
});
