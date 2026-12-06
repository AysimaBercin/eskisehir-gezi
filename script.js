// ETİKETLER: sitenin Google Haritalar'dan farkı.
// Gençlerin önemsediği şeyler: priz var mı, ders çalışılır mı, cebe uygun mu?
const ETIKETLER = {
  priz:    "🔌 Priz var",
  wifi:    "📶 Wi-Fi",
  sessiz:  "🤫 Sessiz",
  ucuz:    "💸 Öğrenci bütçesi",
  sohbet:  "💬 Sohbete uygun",
  manzara: "🌅 Manzara"
};

// MODLAR: "Fark etmez" düğmesi bu modlara göre yer seçer.
// Her mod, hangi etiketlerin önemli olduğunu söyler.
const MODLAR = {
  ders:    { yazi: "📚 Ders çalışacağım",   etiketler: ["sessiz", "priz", "wifi"] },
  sohbet:  { yazi: "💬 Arkadaşlarla takılacağız", etiketler: ["sohbet"] },
  butce:   { yazi: "💸 Bütçem az",          etiketler: ["ucuz"] },
  manzara: { yazi: "🌅 Güzel bir manzara",  etiketler: ["manzara"] },
  hic:     { yazi: "🤷 Gerçekten fark etmez", etiketler: [] }
};

// VERİTABANI BAĞLANTISI
// config.js doluysa Supabase'e bağlanır, boşsa örnek verilerle çalışır.
const db = (SUPABASE_URL && SUPABASE_KEY && window.supabase)
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY)
  : null;

// Her tarayıcıya bir kimlik: aynı kişi aynı yere iki kez oy veremesin diye
function tarayiciKimligi() {
  let k = localStorage.getItem("farkeder_kimlik");
  if (!k) {
    k = crypto.randomUUID();
    localStorage.setItem("farkeder_kimlik", k);
  }
  return k;
}
// Bu tarayıcının oy verdiği yerler (düğmeyi "verildi" göstermek için)
const verilenOylar = new Set(JSON.parse(localStorage.getItem("farkeder_oylar") || "[]"));
function oyuHatirla(id) {
  verilenOylar.add(id);
  localStorage.setItem("farkeder_oylar", JSON.stringify([...verilenOylar]));
}

// Sitedeki tüm mekânlar (veritabanından ya da örneklerden dolar)
let mekanlar = [];

// ÖRNEK MEKÂNLAR: sadece veritabanı bağlı değilken kullanılır
const ORNEK_MEKANLAR = [
  {
    id: 1,
    ad: "Odunpazarı Evleri",
    tur: "gezi",
    puan: 5,
    yorum: "Örnek yorum: renkli tarihi evler, yürüyüş için çok güzel.",
    isim: "örnek",
    oy: 42,
    etiketler: ["manzara", "sohbet"],
    enlem: 39.7637,
    boylam: 30.5256
  },
  {
    id: 2,
    ad: "Sazova Parkı",
    tur: "gezi",
    puan: 4,
    yorum: "Örnek yorum: masal şatosu ve geniş yeşil alan.",
    isim: "örnek",
    oy: 27,
    etiketler: ["manzara", "ucuz"],
    enlem: 39.7630,
    boylam: 30.4580
  },
  {
    id: 3,
    ad: "Örnek Kafe (Adalar)",
    tur: "kafe",
    puan: 4,
    yorum: "Örnek yorum: Porsuk kenarında oturmak için güzel.",
    isim: "örnek",
    oy: 35,
    etiketler: ["sohbet", "manzara", "wifi"],
    enlem: 39.7765,
    boylam: 30.5170
  },
  {
    id: 4,
    ad: "Örnek Çalışma Kafesi",
    tur: "kafe",
    puan: 4,
    yorum: "Örnek yorum: her masada priz var, sınav haftası kurtarıcı.",
    isim: "örnek",
    oy: 51,
    etiketler: ["sessiz", "priz", "wifi", "ucuz"],
    enlem: 39.7860,
    boylam: 30.5050
  }
];

// HARİTA: Eskişehir merkezli açılır
const harita = L.map("harita").setView([39.7767, 30.5206], 13);
L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  attribution: "&copy; OpenStreetMap katkıcıları"
}).addTo(harita);

const isaretler = L.layerGroup().addTo(harita);

// Kullanıcının yazdığı metni güvenli hâle getirir (sayfaya kod sızmasın diye)
function temiz(metin) {
  const d = document.createElement("div");
  d.textContent = metin || "";
  return d.innerHTML;
}

// Puanı yıldıza çevirir: 4 -> ★★★★☆
function yildiz(puan) {
  return "★".repeat(puan) + "☆".repeat(5 - puan);
}

// Etiketleri küçük rozetlere çevirir
function rozetler(etiketler) {
  return (etiketler || [])
    .filter(e => ETIKETLER[e])
    .map(e => `<span class="rozet">${ETIKETLER[e]}</span>`)
    .join("");
}

// FİLTRE: seçili tür ve etiketler
let seciliTur = "hepsi";
const seciliEtiketler = new Set();

// Mekânları haritaya ve listeye çizer
function goster() {
  isaretler.clearLayers();
  const liste = document.getElementById("liste");
  liste.innerHTML = "";

  const secilenler = mekanlar.filter(m =>
    (seciliTur === "hepsi" || m.tur === seciliTur) &&
    [...seciliEtiketler].every(e => (m.etiketler || []).includes(e))
  ).sort((a, b) => (b.oy || 0) - (a.oy || 0));  // en çok oylanan en üstte

  secilenler.forEach(m => {
    m.isaret = L.marker([m.enlem, m.boylam])
      .bindPopup(`<b>${temiz(m.ad)}</b><br>${yildiz(m.puan)}<br>${temiz(m.yorum)}`)
      .addTo(isaretler);

    const kart = document.createElement("div");
    kart.className = "kart";
    kart.innerHTML = `
      <h3>${temiz(m.ad)}</h3>
      <div class="tur">${temiz(m.tur)}</div>
      <div class="puan">${yildiz(m.puan)}</div>
      <div class="rozetler">${rozetler(m.etiketler)}</div>
      <p>${temiz(m.yorum)}</p>
      <div class="kart-alt">
        <span class="kim">— ${temiz(m.isim || "anonim")}</span>
        <button type="button" class="oy-dugme">👍 Ben de öneriyorum · <b>${m.oy || 0}</b></button>
      </div>`;
    // Oy ver: aynı tarayıcı aynı yere bir kez oy verebilir
    const oyDugme = kart.querySelector(".oy-dugme");
    if (verilenOylar.has(m.id)) oyDugme.classList.add("verildi");
    oyDugme.addEventListener("click", () => oyVer(m));
    liste.appendChild(kart);
  });

  if (secilenler.length > 0) {
    harita.fitBounds(secilenler.map(m => [m.enlem, m.boylam]), { padding: [40, 40] });
  } else {
    liste.innerHTML = "<p>Bu filtreye uyan öneri henüz yok. İlk sen öner! 👇</p>";
  }
}

// OY VERME: veritabanına kaydeder
async function oyVer(m) {
  if (verilenOylar.has(m.id)) return;

  if (db) {
    const { error } = await db.from("oylar").insert({ mekan_id: m.id, oylayan: tarayiciKimligi() });
    // 23505 = bu tarayıcı zaten oy vermiş
    if (error && error.code !== "23505") {
      alert("Oy kaydedilemedi, birazdan tekrar dene.");
      console.error(error);
      return;
    }
    if (!error) m.oy = (m.oy || 0) + 1;
  } else {
    m.oy = (m.oy || 0) + 1;
  }
  oyuHatirla(m.id);
  goster();
  ustBolumuCiz();
}

// EN ÜST BÖLÜM: Günün mekânı + En çok oylananlar
// Günün mekânı her gün değişir ama o gün herkes aynı yeri görür (tarihe göre seçilir).
function gununMekani() {
  const bugun = new Date();
  const gunNo = Math.floor(Date.UTC(bugun.getFullYear(), bugun.getMonth(), bugun.getDate()) / 86400000);
  // Puanı 4 ve üstü olanlar arasından seç
  const iyiler = mekanlar.filter(m => m.puan >= 4);
  const havuz = iyiler.length > 0 ? iyiler : mekanlar;
  return havuz[gunNo % havuz.length];
}

function ustBolumuCiz() {
  if (mekanlar.length === 0) return;
  const g = gununMekani();
  document.getElementById("gunun-mekani").innerHTML = `
    <div class="gm-ikon">⭐</div>
    <div class="gm-yazi">
      <div class="gm-etiket">Günün mekânı</div>
      <div class="gm-ad">${temiz(g.ad)}</div>
      <div class="gm-puan">${yildiz(g.puan)}</div>
    </div>
    <button type="button" class="gm-dugme" id="gunun-goster">Git 👉</button>`;
  document.getElementById("gunun-goster").onclick = () => haritadaGoster(g);

  const enIyiler = [...mekanlar].sort((a, b) => (b.oy || 0) - (a.oy || 0)).slice(0, 3);
  const madalya = ["🥇", "🥈", "🥉"];
  document.getElementById("en-cok-oylanan").innerHTML = `
    <div class="etiket-ust">🔥 Gençlerin en çok oyladıkları</div>
    <ol class="sira">
      ${enIyiler.map((m, i) => `
        <li data-i="${mekanlar.indexOf(m)}">
          <span class="madalya">${madalya[i]}</span>
          <span class="sira-ad">${temiz(m.ad)}</span>
          <span class="sira-oy">👍 ${m.oy || 0}</span>
        </li>`).join("")}
    </ol>`;
  document.querySelectorAll("#en-cok-oylanan li").forEach(li => {
    li.onclick = () => haritadaGoster(mekanlar[Number(li.dataset.i)]);
  });
}

// Bir mekânı haritada açar (filtreleri temizleyerek)
function haritadaGoster(m) {
  seciliTur = "hepsi";
  document.getElementById("tur").value = "hepsi";
  seciliEtiketler.clear();
  document.querySelectorAll("#etiket-filtre .cip").forEach(c => c.classList.remove("secili"));
  goster();
  document.getElementById("harita").scrollIntoView({ behavior: "smooth" });
  harita.setView([m.enlem, m.boylam], 16);
  m.isaret.openPopup();
}

// Tür seçimi
document.getElementById("tur").addEventListener("change", e => {
  seciliTur = e.target.value;
  goster();
});

// Etiket düğmelerini oluştur (filtre için)
const etiketKutusu = document.getElementById("etiket-filtre");
Object.entries(ETIKETLER).forEach(([anahtar, yazi]) => {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "cip";
  b.textContent = yazi;
  b.addEventListener("click", () => {
    if (seciliEtiketler.has(anahtar)) seciliEtiketler.delete(anahtar);
    else seciliEtiketler.add(anahtar);
    b.classList.toggle("secili");
    goster();
  });
  etiketKutusu.appendChild(b);
});

// BAŞLANGIÇ: mekânları yükle ve sayfayı çiz
async function mekanlariYukle() {
  const durum = document.getElementById("durum");
  if (!db) {
    mekanlar = ORNEK_MEKANLAR;
    durum.textContent = "Örnek verilerle çalışıyor (veritabanı bağlı değil).";
    durum.hidden = false;
  } else {
    const { data, error } = await db
      .from("mekanlar")
      .select("*")
      .order("oy", { ascending: false });
    if (error) {
      console.error(error);
      mekanlar = ORNEK_MEKANLAR;
      durum.textContent = "Veritabanına ulaşılamadı, şimdilik örnekler gösteriliyor.";
      durum.hidden = false;
    } else {
      mekanlar = data;
      durum.hidden = true;
    }
  }
  goster();
  ustBolumuCiz();
}
mekanlariYukle();

// "FARK ETMEZ" DÜĞMESİ: moda göre bir yer seçer
// Puanı: moda uyan her etiket 2 puan + mekânın yıldızı. En iyiler arasından rastgele seçer.
let sonSecilen = null;

function yerSec(modAnahtari) {
  const mod = MODLAR[modAnahtari];
  const sonuc = document.getElementById("fark-sonuc");

  let adaylar = mekanlar.map(m => {
    const uyan = mod.etiketler.filter(e => (m.etiketler || []).includes(e)).length;
    return { m, uyan, skor: uyan * 2 + m.puan };
  });

  // Mod etiket istiyorsa, en az bir etiketi uyanları al
  if (mod.etiketler.length > 0) adaylar = adaylar.filter(a => a.uyan > 0);

  if (adaylar.length === 0) {
    sonuc.innerHTML = `<p>Bu moda uygun öneri henüz yok. <a href="#oner">İlk sen öner!</a></p>`;
    sonuc.hidden = false;
    return;
  }

  const enYuksek = Math.max(...adaylar.map(a => a.skor));
  let iyiler = adaylar.filter(a => a.skor >= enYuksek - 1);
  // Aynı yeri art arda söylemesin
  if (iyiler.length > 1) iyiler = iyiler.filter(a => a.m !== sonSecilen);
  const secilen = iyiler[Math.floor(Math.random() * iyiler.length)].m;
  sonSecilen = secilen;

  sonuc.innerHTML = `
    <div class="sonuc-baslik">Bize sorarsan fark eder: 👉</div>
    <h3>${temiz(secilen.ad)}</h3>
    <div class="puan">${yildiz(secilen.puan)}</div>
    <div class="rozetler">${rozetler(secilen.etiketler)}</div>
    <p>"${temiz(secilen.yorum)}" <span class="kim">— ${temiz(secilen.isim || "anonim")}</span></p>
    <button type="button" class="dugme ikinci" id="haritada-goster">Haritada göster</button>
    <button type="button" class="dugme ikinci" id="baska-sec">Beğenmedim, başka 🔄</button>`;
  sonuc.hidden = false;

  document.getElementById("baska-sec").onclick = () => yerSec(modAnahtari);
  document.getElementById("haritada-goster").onclick = () => haritadaGoster(secilen);
}

// Mod düğmelerini oluştur
const modKutusu = document.getElementById("modlar");
Object.entries(MODLAR).forEach(([anahtar, mod]) => {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "mod";
  b.textContent = mod.yazi;
  b.addEventListener("click", () => {
    document.querySelectorAll("#modlar .mod").forEach(x => x.classList.remove("secili"));
    b.classList.add("secili");
    yerSec(anahtar);
  });
  modKutusu.appendChild(b);
});

// KAFE ÖNER FORMU
// Etiket kutucuklarını oluştur
const formEtiketler = document.getElementById("f-etiketler");
Object.entries(ETIKETLER).forEach(([anahtar, yazi]) => {
  const l = document.createElement("label");
  l.className = "kutucuk";
  l.innerHTML = `<input type="checkbox" value="${anahtar}"> ${yazi}`;
  formEtiketler.appendChild(l);
});

// Konum seçmek için küçük harita: tıklanan yere işaret koyar
const secimHaritasi = L.map("secim-haritasi").setView([39.7767, 30.5206], 13);
L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  attribution: "&copy; OpenStreetMap katkıcıları"
}).addTo(secimHaritasi);

let secilenKonum = null;
let secimIsareti = null;

secimHaritasi.on("click", e => {
  secilenKonum = e.latlng;
  if (secimIsareti) secimIsareti.remove();
  secimIsareti = L.marker(e.latlng).addTo(secimHaritasi);
  document.getElementById("konum-bilgi").textContent = "📍 Konum seçildi.";
});

document.getElementById("oner-form").addEventListener("submit", async e => {
  e.preventDefault();
  const mesaj = document.getElementById("form-mesaj");
  const gonderDugmesi = e.target.querySelector("button[type=submit]");

  if (!secilenKonum) {
    mesaj.textContent = "Lütfen önce haritada kafenin yerine tıkla.";
    return;
  }

  const yeni = {
    ad: document.getElementById("f-ad").value.trim(),
    tur: document.getElementById("f-tur").value,
    puan: Number(document.getElementById("f-puan").value),
    yorum: document.getElementById("f-yorum").value.trim(),
    isim: document.getElementById("f-isim").value.trim() || "anonim",
    etiketler: [...formEtiketler.querySelectorAll("input:checked")].map(i => i.value),
    enlem: secilenKonum.lat,
    boylam: secilenKonum.lng
  };

  gonderDugmesi.disabled = true;
  mesaj.textContent = "Gönderiliyor…";

  if (db) {
    // Veritabanına kaydet ve kaydedilen satırı geri al
    const { data, error } = await db.from("mekanlar").insert(yeni).select().single();
    gonderDugmesi.disabled = false;
    if (error) {
      console.error(error);
      mesaj.textContent = "Kaydedilemedi. Konum Eskişehir içinde mi, alanlar dolu mu? Tekrar dene.";
      return;
    }
    mekanlar.push(data);
    mesaj.textContent = "Teşekkürler! Önerin kaydedildi, artık herkes görebiliyor. 🎉";
  } else {
    gonderDugmesi.disabled = false;
    yeni.id = Date.now();
    yeni.oy = 0;
    mekanlar.push(yeni);
    mesaj.textContent = "Teşekkürler! (Veritabanı bağlı olmadığı için önerin sadece sende görünüyor.)";
  }

  goster();
  ustBolumuCiz();
  e.target.reset();
  if (secimIsareti) secimIsareti.remove();
  secilenKonum = null;
  document.getElementById("konum-bilgi").textContent = "📍 Henüz konum seçilmedi.";
});
