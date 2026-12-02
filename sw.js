/* オフライン用サービスワーカー: 初回のオンライン表示でアプリと地図ライブラリを端末に保存する */
var CACHE = "kyotsu-geo-v1";
var CORE = ["./", "index.html", "manifest.webmanifest", "icon-192.png", "icon-512.png", "apple-touch-icon.png", "favicon-32.png"];
var CDN = [
  "https://cdnjs.cloudflare.com/ajax/libs/d3/3.5.17/d3.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/topojson/1.6.9/topojson.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/datamaps/0.5.9/datamaps.world.min.js",
  "https://fonts.googleapis.com/css2?family=Shippori+Mincho:wght@600;800&family=Zen+Kaku+Gothic+New:wght@400;500;700&display=swap"
];
self.addEventListener("install", function(e){
  e.waitUntil(caches.open(CACHE).then(function(c){
    var core = Promise.all(CORE.map(function(u){ return c.add(u).catch(function(){}); }));
    var cdn = Promise.all(CDN.map(function(u){
      return fetch(new Request(u, {mode:"no-cors"})).then(function(r){ return c.put(u, r); }).catch(function(){});
    }));
    return Promise.all([core, cdn]);
  }).then(function(){ return self.skipWaiting(); }));
});
self.addEventListener("activate", function(e){
  e.waitUntil(caches.keys().then(function(ks){
    return Promise.all(ks.filter(function(k){ return k!==CACHE; }).map(function(k){ return caches.delete(k); }));
  }).then(function(){ return self.clients.claim(); }));
});
function store(req, res){
  if(res && (res.ok || res.type==="opaque")){ var cp = res.clone(); caches.open(CACHE).then(function(c){ c.put(req, cp); }); }
  return res;
}
self.addEventListener("fetch", function(e){
  var req = e.request;
  if(req.method!=="GET") return;
  var url = new URL(req.url);
  if(url.origin===self.location.origin){
    /* 自分のファイル: オンラインなら最新を取得し、つながらなければ保存済みを使う */
    e.respondWith(new Promise(function(resolve){
      var done = false;
      function fallback(){ caches.match(req, {ignoreSearch:true}).then(function(h){ if(!done){ done = true; resolve(h || Response.error()); } }); }
      var t = setTimeout(fallback, 4000);
      fetch(req).then(function(r){ clearTimeout(t); if(!done){ done = true; resolve(store(req, r)); } else store(req, r); }).catch(function(){ clearTimeout(t); fallback(); });
    }));
    return;
  }
  /* 外部のライブラリ・フォント: 保存済みを優先し、なければ取得して保存する */
  e.respondWith(caches.match(req).then(function(h){
    return h || fetch(req).then(function(r){ return store(req, r); });
  }));
});
