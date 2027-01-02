// Ortak yardımcılar: biçimlendirme, rozetler, veri çekme.

// "sanayi" verideki kaba grup: finans dışı bütün şirketler (THYAO, TCELL, BIMAS da). "Sanayi" yazmak yanıltıyordu
// (10 Aralık 2026 inceleme raporu, site madde 9); grubun kendisi değişmedi.
const GRUP_ADLARI = { sanayi: "Reel sektör", banka: "Banka", sigorta: "Sigorta", holding: "Holding", gyo: "GYO", endeks: "Endeks", emtia: "Emtia", etf: "ABD ETF", abd: "ABD hissesi", abd_endeks: "ABD endeksi" };
const ZD_ADLARI = { "4h": "4 saatlik", "1d": "Günlük" };

// ABD sekmesi: hisselerin konu etiketi (ör. "Yarı iletken"). Renk konunun ayarlardaki sırasından (API → konu_no): aynı konu
// her yerde aynı renk, ilk 15 konu birbirinden ayrı.
const KONU_RENKLERI = ["#38bdf8", "#a78bfa", "#f5b83d", "#2dd4bf", "#f472b6", "#fb923c", "#34d399", "#60a5fa", "#e879f9", "#a3e635",
  "#d6b28a", "#94a3b8", "#fda4af", "#c7d2fe", "#fde047"];
function konuRengi(no) {
  return KONU_RENKLERI[(Number(no) || 0) % KONU_RENKLERI.length];
}
function konuEtiketi(konu, no) {
  return `<span class="konu-etiket" style="--konu:${konuRengi(no)}">${kacis(konu)}</span>`;
}

function kacis(metin) {
  return String(metin ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function sayi(x, basamak = 2) {
  if (x === null || x === undefined || Number.isNaN(x)) return "–";
  const r = Math.round(x * 10 ** basamak) / 10 ** basamak;     // sıfıra yuvarlanan eksi değer "-0,0" yazılmasın
  // Eksi işareti her yerde "−" (site raporu, düzenleme sonrası, madde 21: "-20", "-0,002" kalmasın)
  return new Intl.NumberFormat("tr-TR", { minimumFractionDigits: basamak, maximumFractionDigits: basamak })
    .format(r === 0 ? 0 : r).replace(/^-/, "−");
}

// Yüzde yazımı her yerde aynı (Türkçe yazım kuralı): işaret önde, yüzde işareti sayının önünde, eksi için "−": +%1,47, −%0,30.
// İşaret yuvarlanmış değere göre: −%0,00 yazılmaz.
function yuzdeYaz(d, basamak = 2, isaret = true) {
  if (d === null || d === undefined || Number.isNaN(d)) return "–";
  const r = Math.round(d * 10 ** basamak) / 10 ** basamak;
  return `${isaret && r > 0 ? "+" : r < 0 ? "−" : ""}%${sayi(Math.abs(r), basamak)}`;
}

// Sunucudan hazır gelen metinlerde (haber gerekçesi, kural gözlemi) eski yazımı düzelt: "+390%" → "+%390", "%-0,1" →
// "−%0,1", "-0,70" → "−0,70", "2026-10-22" → "22.10.2026" (site raporu, düzenleme sonrası, madde 21-22).
function metinBicimi(m) {
  if (!m) return m;
  return String(m)
    .replace(/(?<![\w%.,])([+\-−]?)(\d+(?:[.,]\d+)?)\s*%/g, (_, i, x) => `${i === "-" ? "−" : i}%${x}`)
    .replace(/%\s*[-−](\d)/g, "−%$1")
    .replace(/(?<![\w.,\-−[])-(?=\d)/g, "−")
    .replace(/(?<!\d)(\d{4})-(\d{2})-(\d{2})(?![\dT:])/g, "$3.$2.$1");
}

function yuzde(x, basamak = 2) {
  if (x === null || x === undefined) return "–";
  return yuzdeYaz(x * 100, basamak);
}

// İşaretsiz artı: oran, pay, hata gibi yönü olmayan yüzdeler ("%12", "−%3").
function yuzdeSade(x, basamak = 0) {
  return x === null || x === undefined ? "–" : yuzdeYaz(x * 100, basamak, false);
}

function yonSinifi(x) {
  if (!x) return "";
  return x > 0 ? "arti" : "eksi";
}

function etiketSinifi(etiket) {
  return { "GÜÇLÜ AL": "guclu-al", "AL": "al", "TUT": "tut", "SAT": "sat", "GÜÇLÜ SAT": "guclu-sat" }[etiket] || "yok";
}

function rozet(sinyal) {
  if (!sinyal) return '<span class="rozet yok">–</span>';
  return `<span class="rozet ${etiketSinifi(sinyal.etiket)}" title="Puan ${sayi(sinyal.puan, 3)}">${kacis(sinyal.etiket)}</span>`;
}

// Endeks kartı: Panel'deki BIST 100 / BIST 30 ve ABD sekmesindeki ABD endeksleri (S&P 500 gibi) aynı görünür; altında son 30
// işlem gününün kapanışları (API → seyir; eski yanıtta yoksa çizilmez). Çizgi 30 günlük değişim artıysa yeşil, eksiyse kırmızı
// (kullanıcının isteği, 25 Aralık 2026; 60 gün çok uzundu). Tıklayınca grafik sayfası.
const ENDEKS_GUN = 30;
const endeksSeyri = (kapanislar) => (kapanislar || []).slice(-(ENDEKS_GUN + 1));   // 30 günlük değişim için 31 kapanış gerekir
function endeksKarti(e) {
  const s = endeksSeyri(e.seyir);
  const getiri = s.length > 2 ? s[s.length - 1] / s[0] - 1 : null;
  return `
    <a class="kart tik${getiri === null ? "" : " b-endeks"}" href="hisse.html?kod=${encodeURIComponent(e.kod)}">
      <div class="ust-satir"><span class="baslik">${kacis(e.ad)}</span><span class="soluk kucuk">${kacis(e.kod)}${abdGunIci(e)}</span></div>
      <div class="fiyat">${sayi(e.fiyat)} <span class="kucuk ${yonSinifi(e.degisim)}">${yuzde(e.degisim)}</span></div>
      <div class="sinyaller">
        <div><span class="soluk kucuk">4 saatlik</span>${rozet(e.sinyal["4h"])}</div>
        <div><span class="soluk kucuk">Günlük</span>${rozet(e.sinyal["1d"])}</div>
      </div>
      ${getiri === null ? "" : `<span class="b-endeks-egri" title="Son ${s.length - 1} işlem günü">${miniEgri(s, getiri >= 0 ? "var(--al-guclu)" : "var(--sat-guclu)")}<small>${s.length - 1} gün ${yuzde(getiri, 1)}</small></span>`}
    </a>`;
}

// Tablolarda arama (kullanıcının isteği, 20 Aralık 2026): Panel'deki takip listesi, ABD hisseleri ve ETF'ler. Sayfalar
// arasında hisse aranmasın: yazınca eşleşenlerin hepsi tek listede görünür. Büyük-küçük harf ve Türkçe harf farkı
// gözetilmez ("turk" → "Türk", "is" → "İŞ").
function aramaSade(m) {
  return String(m ?? "").toLocaleLowerCase("tr-TR").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i").trim();
}
function aramaUyar(sorgu, ...alanlar) {
  const q = aramaSade(sorgu);
  return !q || alanlar.some((a) => aramaSade(a).includes(q));
}
// Arama kutusu: her tuşta degisti(metin); Esc kutuyu temizler; Enter ilk sonucu açar (ac).
function aramaKutusuKur(kutu, degisti, ac) {
  kutu.addEventListener("input", () => degisti(kutu.value));
  kutu.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && kutu.value) {
      kutu.value = "";
      degisti("");
    } else if (e.key === "Enter") {
      e.preventDefault();
      ac();
    }
  });
}
// Arama sonucunun özeti, kutunun yanında: "3 hisse bulundu" / "Eşleşen yok"; arama boşsa boş.
function aramaOzeti(sorgu, adet, birim = "hisse") {
  if (!aramaSade(sorgu)) return "";
  return adet ? `${adet} ${birim} bulundu` : "Eşleşen yok";
}

// Karar puanı = Kedi Gözü puanı: sanal hesabın alım-satım kararını veren puan (−1 … +1, ekranda −100 … +100).
// Hesap, günlük ve 4 saatlik puanın ikisi de AL ve ortalamaları alım eşiğinin (+50, GÜÇLÜ AL sınırı) üstündeyken alır;
// biri SAT olunca satar. Filtreler (piyasa, isabet, oynaklık) Hesap sayfasında.
const KARAR_ESIGI = 0.5;
const KARAR_AGIRLIK = { teknik: 0.4, sira: 0.2, bilanco: 0.2, revizyon: 0.2, haber: 0.15 };   // motorlar/kedi_puani.AGIRLIK
// Tam bilgide yüzde payları (toplam 1,15 olduğundan 100'e oranlanır): teknik %35, üçü %17, haber %13.
const KARAR_PAY = Object.fromEntries(Object.entries(KARAR_AGIRLIK).map(([k, v]) => [k, v / 1.15]));
const KARAR_ACIKLAMA = "Karar puanı (Kedi Gözü puanı): sanal hesabın alım-satım kararını veren puan, −100 … +100. "
  + "Beş bileşen, tam bilgide paylar: en isabetli 5 gösterge %35, XU100 sıralaması %17, bilanço sürprizi %17, "
  + "kurum hedef revizyonu %17, haber puanı %13. O an bilgisi olmayan bileşen dışarıda kalır, kalanlar 100'e tamamlanır. "
  + "+10'un üstü AL, +50'nin üstü GÜÇLÜ AL. Hesap, günlük ve 4 saatlik ikisi de AL ve ortalamaları +50'nin üstündeyken alır "
  + "(piyasa, isabet ve oynaklık filtrelerinden geçerse); biri SAT olunca satar.";

function puan100(p) {
  if (p === null || p === undefined) return "–";
  const r = Math.round(p * 100);
  return `${r > 0 ? "+" : r < 0 ? "−" : ""}${Math.abs(r)}`;
}

// Panel ve hisse başlığı için karar puanı rozetleri (konsey_kisa: {zd: {karar, kedi_puan, …}}).
// altinKolu: ALTIN hesapta karar puanıyla değil altın kolunun aylık kuralıyla alınıp satılır; "alım koşulu" yerine bu yazılır.
function kararPuaniHtml(ko, sade = false, altinKolu = false) {
  if (!ko) return '<span class="soluk">–</span>';
  const parca = (z) => {
    const k = ko[z];
    if (!k || k.kedi_puan === null || k.kedi_puan === undefined) return "";
    return `<span class="karar-parca"><span class="soluk kucuk">${z === "1d" ? '<span class="uzun-ad">Günlük</span><span class="kisa-ad" title="Günlük">G</span>' : "4s"}</span>
      <span class="rozet ${etiketSinifi(k.karar)}" style="min-width:0">${kacis(k.karar)}</span>
      <b class="${yonSinifi(Math.round(k.kedi_puan * 100))}">${puan100(k.kedi_puan)}</b></span>`;
  };
  const g = ko["1d"]?.kedi_puan, d = ko["4h"]?.kedi_puan;
  const alis = g !== null && g !== undefined && d !== null && d !== undefined && g > 0.1 && d > 0.1 && (g + d) / 2 > KARAR_ESIGI;
  const satis = (g !== null && g !== undefined && g < -0.1) || (d !== null && d !== undefined && d < -0.1);
  const durum = altinKolu ? '<span class="karar-durum" title="Hesap ALTIN’ı bu puanla almaz ve satmaz: altın kolu (hesabın altın payı) ayda bir kendi kuralıyla ALTIN ile nakit arasında durur. Ayrıntı Hesap sayfasında, Altın kolu satırında.">hesapta altın kolu kuralı</span>'
    : alis ? '<span class="karar-durum al" title="Günlük ve 4 saatlik ikisi de AL, ortalama +50\'nin üstünde: hesabın puan koşulu sağlanıyor (alım için filtrelerden de geçmeli)">alım koşulu</span>'
    : satis ? '<span class="karar-durum sat" title="Puanlardan biri SAT: hesap bu hisseyi elindeyse satar, yenisini almaz">satış koşulu</span>' : "";
  const icerik = `${parca("1d")}${parca("4h")}`;
  return icerik ? `<span class="karar-puani${sade ? " sade" : ""}">${icerik}${durum}</span>` : '<span class="soluk">–</span>';
}

function oyRozeti(oy) {
  if (oy === null || oy === undefined) return '<span class="rozet yok">–</span>';
  if (oy > 0) return '<span class="rozet al">AL</span>';
  if (oy < 0) return '<span class="rozet sat">SAT</span>';
  return '<span class="rozet tut">TUT</span>';
}

// Tarih yazımı her yerde aynı: yalnız gün "02.12.2026", saatli an "2 Ara 18:34" (Türkiye saati).
const AY_KISA = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];
function tarihMetni(iso) {
  if (!iso) return "–";
  const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}.${m[2]}.${m[1]}` : String(iso);
}

function zamanMetni(iso) {
  if (!iso) return "–";
  if (String(iso).length <= 10) return tarihMetni(iso);
  const t = new Date(iso);
  if (Number.isNaN(t.getTime())) return String(iso);
  const p = Object.fromEntries(new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit",
    hourCycle: "h23", timeZone: "Europe/Istanbul" }).formatToParts(t).map((x) => [x.type, x.value]));
  return `${p.day} ${AY_KISA[Number(p.month) - 1]} ${p.hour}:${p.minute}`;
}

// En yakın direnç (üst satır) ve destek (alt satır), şimdiki fiyata uzaklıklarıyla; tek sütunda (site raporu, düzenleme
// sonrası, madde 15: masaüstünde liste 1440 px'e sığsın). Üstüne gelince 3'er seviye ve güçleri.
function seviyeHucresi(seviyeler, fiyat) {
  const destek = seviyeler?.destek || [], direnc = seviyeler?.direnc || [];
  if ((!destek.length && !direnc.length) || !fiyat) return '<td class="sag soluk">–</td>';
  const uzaklik = (s) => `${s.fiyat > fiyat ? "+" : "−"}%${sayi(Math.abs(s.fiyat / fiyat - 1) * 100, 1)}`;
  const baslik = [...direnc.map((s, i) => `R${i + 1}: ${sayi(s.fiyat, 2)} (${uzaklik(s)}, güç ${sayi(s.guc, 0)})`),
    ...destek.map((s, i) => `D${i + 1}: ${sayi(s.fiyat, 2)} (${uzaklik(s)}, güç ${sayi(s.guc, 0)})`)].join("\n");
  const satir = (s, harf, sinif) => s
    ? `<span class="seviye-satir"><span class="soluk kucuk">${harf}</span> <b class="${sinif}">${sayi(s.fiyat, 2)}</b> <span class="kucuk soluk">${uzaklik(s)}</span></span>`
    : `<span class="seviye-satir soluk">${harf} –</span>`;
  return `<td class="sag seviye-hucre" title="${kacis(baslik)}">${satir(direnc[0], "R", "eksi")}${satir(destek[0], "D", "arti")}</td>`;
}

async function getir(url, secenek) {
  // Telefon kopyasında (yayin.js) veri şifreli paketlerden okunur; değişiklik yapılamaz.
  if (window.kediYayin) {
    if (secenek?.method && secenek.method !== "GET") throw new Error("Telefon kopyasında değişiklik yapılamaz.");
    return window.kediYayin.getir(url);
  }
  const yanit = await fetch(url, secenek);
  if (!yanit.ok) throw new Error(`${url}: ${yanit.status}`);
  return yanit.json();
}

// Dış kaynaktan gelen adres (haber, KAP) yalnız http(s) ise bağlantı olur; başka şemada (javascript: gibi) düz metin kalır.
function disBaglanti(adres, metin) {
  const temiz = String(adres ?? "").trim();
  return /^https?:\/\//i.test(temiz) ? `<a href="${kacis(temiz)}" target="_blank" rel="noopener">${kacis(metin)}</a>` : kacis(metin);
}

async function guncellemeBaslat(tur, dugme) {
  dugme.disabled = true;
  const eski = dugme.textContent;
  try {
    const s = await getir(`/api/guncelle/${tur}`, { method: "POST" });
    dugme.textContent = "Güncelleme başladı…";
    setTimeout(() => location.reload(), 25000);
    return s;
  } catch (e) {
    dugme.textContent = "Başlatılamadı";
    setTimeout(() => { dugme.textContent = eski; dugme.disabled = false; }, 3000);
  }
}

// Haber puanı rozeti (0-100, 50 nötr). Dil modelsiz geçici puan "*" ile işaretlenir.
// geminiVar === false: Gemini anahtarı yok; olay yoksa "kapalı", yalnızca kural tablosundan gelen puan soluk "kural".
function puanRozeti(p, geminiVar = true) {
  if (geminiVar === false) {
    if (!p || !(p.olay_sayisi > 0)) {
      return '<span class="rozet yok" title="Gemini anahtarı tanımlı değil: haber puanı kapalı. Yalnızca kural tablosundaki olaylar (geri alım, temettü, devre kesici …) puanlanır; şu an öyle bir olay yok.">kapalı</span>';
    }
    const sinifK = p.puan >= 60 ? "al" : p.puan <= 40 ? "sat" : "tut";
    const baslikK = `Haber puanı ${sayi(p.puan, 1)} · ${p.olay_sayisi} olay · ${zamanMetni(p.zaman)} · Gemini anahtarı yok: yalnızca kural tablosu, haberlerin çoğu değerlendirilmedi`;
    return `<span class="rozet puan ${sinifK} guvensiz" title="${kacis(baslikK)}">${sayi(p.puan, 0)} <span class="kucuk">kural</span></span>`;
  }
  if (!p) return '<span class="rozet yok" title="Henüz puanlanmadı">–</span>';
  const sinif = p.puan >= 60 ? "al" : p.puan <= 40 ? "sat" : "tut";
  const not = p.dil_modelsiz ? " · geçici: dil modelsiz puan (Gemini değerlendirmesi bekleniyor)" : "";
  const baslik = `Haber puanı ${sayi(p.puan, 1)} · ${p.olay_sayisi ?? 0} olay · ${zamanMetni(p.zaman)}${not}`;
  return `<span class="rozet puan ${sinif}" title="${kacis(baslik)}">${sayi(p.puan, 0)}${p.dil_modelsiz ? "*" : ""}</span>`;
}

function etkiOku(etki) {
  if (etki === null || etki === undefined) return '<span class="soluk" title="Puanlanmayı bekliyor">…</span>';
  if (etki > 0.005) return `<span class="arti" title="Etki ${sayi(etki, 2)}">▲</span>`;
  if (etki < -0.005) return `<span class="eksi" title="Etki ${sayi(etki, 2)}">▼</span>`;
  return `<span class="soluk" title="Etki ${sayi(etki, 2)}">■</span>`;
}

// Fiyat skoru rozeti (0 ucuz … 100 aşırı pahalı)
function fiyatSkoruRozeti(d) {
  if (!d || d.fiyat_skoru === null || d.fiyat_skoru === undefined) return '<span class="rozet yok" title="Hesaplanmadı">–</span>';
  const s = d.fiyat_skoru;
  const sinif = s < 40 ? "al" : s >= 60 ? "sat" : "tut";
  return `<span class="rozet puan ${sinif}" title="${kacis(`Fiyat skoru ${sayi(s, 1)}: ${d.bant || ""}`)}">${sayi(s, 0)} <span class="kucuk">${kacis(d.bant || "")}</span></span>`;
}

// Rozetler: bilanço (son 7 gün kırmızı), temettü (durum, brüt, verim), aktif tedbir
function tarihKisa(t) {
  return t ? `${t.slice(8, 10)}.${t.slice(5, 7)}` : "–";
}

// Bilanço rozetinin kimliği: takip listesinde bütün satırlarda aynı olan rozet bir kez yazılır (ana.js).
const bilancoAnahtari = (b) => (b ? `${b.durum}|${b.donem}|${b.kalan_gun ?? ""}|${b.aciklama ?? ""}` : null);

function rozetlerHtml(r, atlananBilanco = null) {
  if (!r) return "";
  const parca = [];
  const b = r.bilanco;
  if (b && bilancoAnahtari(b) !== atlananBilanco) {
    parca.push(b.durum === "açıklandı"
      ? `<span class="minirozet" title="${kacis(b.donem)} finansal rapor ${kacis(b.aciklama)} tarihinde açıklandı">Bilanço ${kacis(b.donem)} açıklandı</span>`
      : `<span class="minirozet ${b.kirmizi ? "kirmizi" : ""}" title="${kacis(b.donem)} finansal raporu için son gün ${kacis(b.son_gun)}">Bilanço ${kacis(b.donem)} · ${b.kalan_gun} gün</span>`);
  }
  const t = r.temettu;
  if (t) {
    parca.push(`<span class="minirozet temettu" title="Brüt ${sayi(t.brut_tl, 4)} TL, net ${sayi(t.net_tl, 4)} TL · hak kullanım ${tarihMetni(t.hak_kullanim)}, ödeme ${tarihMetni(t.odeme)} · kaynak ${kacis(t.kaynak)}">
      Temettü ${sayi(t.brut_tl, 2)} TL${t.verim != null ? ` · %${sayi(t.verim * 100, 1)}` : ""} · ${tarihKisa(t.hak_kullanim)} · ${kacis(t.durum || "")}</span>`);
  }
  if (r.tedbir) parca.push('<span class="minirozet kirmizi" title="SPK / Borsa İstanbul tedbiri aktif">TEDBİR</span>');
  return parca.length ? `<div class="rozetler">${parca.join("")}</div>` : "";
}

// Barın tam verisinin geldiği an (Türkiye saati; motorlar/kedi_puani.py bar_kesin_ani ile aynı kural). 4 saatlik bar:
// başlangıç + 4 saat, en geç o günün seans sonu (18:10); günlük bar: o günün 18:10'u; üstüne kaynağın 15 dakikalık gecikmesi.
// Sinyal mantığına dokunmaz; yalnızca ekranda "bar henüz kapanmadı" notu için.
const KAYNAK_GECIKME = 15 * 60 * 1000;
function barKapanisi(zaman, zd) {
  if (!zaman) return null;
  const z = String(zaman);
  let son = new Date(`${z.slice(0, 10)}T18:10:00+03:00`).getTime();
  if (zd !== "1d" && z.length > 10) son = Math.min(son, new Date(z).getTime() + 4 * 3600 * 1000);
  return new Date(son + KAYNAK_GECIKME);
}

// Son bar henüz kapanmadıysa kısa not (ör. "bar kapanmadı · kapanış 17:00"); kapandı ama son 15 dakikasının verisi daha
// gelmediyse "bar kesinleşmedi · son verisi 17:15"; tamamsa boş metin.
function acikBarNotu(zaman, zd) {
  const k = barKapanisi(zaman, zd);
  if (!k || Date.now() >= k.getTime()) return "";
  const saat = (t) => new Date(t).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" });
  const kapanis = k.getTime() - KAYNAK_GECIKME;
  return Date.now() < kapanis ? `bar kapanmadı · kapanış ${saat(kapanis)}` : `bar kesinleşmedi · son verisi ${saat(k)}`;
}

// ABD kodlarında (ETF, hisse, endeks) barın kapanışı New York saatine göre: seans 09:30–16:00 (yaz saatiyle birlikte kayar).
const abdMi = (e) => ["etf", "abd", "abd_endeks"].includes(e?.grup);
function abdBarKapanisi(zaman, zd) {
  if (!zaman) return null;
  const z = String(zaman);
  const seansSonu = ["-04:00", "-05:00"].map((o) => new Date(`${z.slice(0, 10)}T16:00:00${o}`)).find((d) =>
    d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "America/New_York" }) === "16:00");
  if (!seansSonu || zd === "1d" || z.length <= 10) return seansSonu || null;
  const bitis = new Date(new Date(z).getTime() + 4 * 3600 * 1000);
  return bitis < seansSonu ? bitis : seansSonu;
}
// Sinyal, barı kapanmadan hesaplandıysa kısa not. New York kapandıktan sonra da sürer: tam mum ancak sabah turunda gelir.
function abdBarNotu(sinyal, zd) {
  const k = abdBarKapanisi(sinyal?.zaman, zd);
  if (!k || !sinyal.hesaplama || new Date(sinyal.hesaplama) >= k) return "";
  if (Date.now() >= k.getTime()) return "gün içi verisi · tam mum sabah 08:00 turunda";
  return `bar kapanmadı · kapanış ${k.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" })}`;
}
// ABD tablosu ve endeks kartı için küçük etiket: günlük sinyal yarım günle hesaplandıysa "gün içi"
function abdGunIci(e) {
  const not = abdMi(e) && abdBarNotu(e.sinyal?.["1d"], "1d");
  return not ? ` <span class="acik-bar kucuk" title="Fiyat ve sinyal New York seansı bitmeden alındı (${kacis(not)}); tam günle değişebilir">gün içi</span>` : "";
}

// Sade görünüm: uzun açıklama notları (p.not) iki satıra katlanır, tıklayınca açılır. Sayfalar içeriği sonradan
// doldurduğu için yeni eklenen notlar da izlenir. Kimliği olan notlar (durum mesajı gibi) katlanmaz.
const NOT_KATLAMA_SINIRI = 200;
function notlariKatla(kok = document) {
  kok.querySelectorAll?.("p.not:not([data-katlama]):not([id])").forEach((p) => {
    p.dataset.katlama = "1";
    if (p.textContent.trim().length > NOT_KATLAMA_SINIRI) p.classList.add("katli");
  });
}
document.addEventListener("click", (e) => {
  const p = e.target.closest("p.not.katli, p.not.acik");
  if (!p || e.target.closest("a, button")) return;
  p.classList.toggle("katli");
  p.classList.toggle("acik");
});
let notZamanlayici = null;
new MutationObserver(() => {
  clearTimeout(notZamanlayici);
  notZamanlayici = setTimeout(() => notlariKatla(), 50);
}).observe(document.documentElement, { childList: true, subtree: true });
document.addEventListener("DOMContentLoaded", () => notlariKatla());

// ===== Genel site raporu uygulaması (3 Aralık 2026) =====

// Madde 7: grafik tekerleği. Sayfa aşağı kaydırılırken fare grafiğin üstüne gelince grafik yakınlaşmasın: tekerlek yalnız
// Ctrl (Mac'te ⌘) basılıyken yakınlaştırır, imlecin altındaki bar yerinde kalır. Sürükleyerek kaydırma ve telefonda iki
// parmakla yakınlaştırma açık kalır. Ctrl'siz tekerlekte grafik üstünde kısa bir ipucu belirir.
const GRAFIK_TEKERLEK = {
  handleScroll: { mouseWheel: false, pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: false },
  handleScale: { mouseWheel: false, pinch: true, axisPressedMouseMove: true, axisDoubleClickReset: true },
};
function ctrlTekerlek(grafik, kutu) {
  if (!kutu) return;
  kutu._grafik = grafik;                       // grafik yeniden kurulursa dinleyici yenisini kullanır
  if (kutu.dataset.tekerlek) return;
  kutu.dataset.tekerlek = "1";
  let sonIpucu = 0;
  kutu.addEventListener("wheel", (e) => {
    const g = kutu._grafik;
    if (!g) return;
    if (!(e.ctrlKey || e.metaKey || kutu.closest("dialog"))) {      // büyütülmüş grafikte (dialog) sayfa kaymaz: tekerlek yeter
      if (Date.now() - sonIpucu > 5000) { sonIpucu = Date.now(); tekerlekIpucu(kutu); }
      return;
    }
    e.preventDefault();                        // tarayıcının sayfa yakınlaştırması da çalışmasın
    const ts = g.timeScale();
    const r = ts.getVisibleLogicalRange();
    if (!r) return;
    const m = ts.coordinateToLogical(e.clientX - kutu.getBoundingClientRect().left) ?? (r.from + r.to) / 2;
    const kat = e.deltaY > 0 ? 1.2 : 1 / 1.2;
    const from = m - (m - r.from) * kat, to = m + (r.to - m) * kat;
    if (to - from >= 8) ts.setVisibleLogicalRange({ from, to });
  }, { passive: false });
}
function tekerlekIpucu(kutu) {
  let i = kutu.querySelector(".tekerlek-ipucu");
  if (!i) {
    i = document.createElement("div");
    i.className = "tekerlek-ipucu";
    i.textContent = "Yakınlaştırmak için Ctrl + tekerlek";
    kutu.appendChild(i);
  }
  i.classList.add("gorunur");
  clearTimeout(i._zaman);
  i._zaman = setTimeout(() => i.classList.remove("gorunur"), 1600);
}

// Madde 14: erişilebilirlik. Tablo başlıkları ekran okuyucuya sütun başlığı olarak bildirilir (scope), canlı değişen
// fiyat ve durum yazıları okunur (aria-live). Sayfalar tabloları sonradan doldurduğu için yeni eklenenler de izlenir.
const CANLI_BOLGELER = ["fiyat", "zamanlayici", "ekle-mesaj", "durum", "guncelleme-durumu", "alarm-mesaj"];
function erisilebilirlikKur(kok = document) {
  kok.querySelectorAll?.("thead th:not([scope])").forEach((th) => th.setAttribute("scope", th.colSpan > 1 ? "colgroup" : "col"));
  kok.querySelectorAll?.("tbody th:not([scope])").forEach((th) => th.setAttribute("scope", "row"));
  for (const id of CANLI_BOLGELER) {
    const el = document.getElementById(id);
    if (el && !el.hasAttribute("aria-live")) { el.setAttribute("aria-live", "polite"); el.setAttribute("aria-atomic", "true"); }
  }
}

// Madde 6: uzun bölümler katlanır (<details class="acilir-bolum">). data-masaustu-acik olanlar geniş ekranda açık başlar,
// telefonda kapalı; kullanıcı açıp kapadıktan sonra dokunulmaz.
function acilirBolumleriKur() {
  const genis = window.matchMedia("(min-width: 761px)").matches;
  document.querySelectorAll("details.acilir-bolum:not([data-kuruldu])").forEach((d) => {
    d.dataset.kuruldu = "1";
    if (genis && d.hasAttribute("data-masaustu-acik")) d.open = true;
  });
}

// ===== Geniş grafik düzeni (25 Aralık 2026; kullanıcının seçtiği 3. örnek, B2 tasarım paketi) =====
// Üst şerit, beş düğmeli alt menü, sayfa ve hisse araması, çizgi ikonlar, küçük grafikler. Stili stil.css'in sonunda (b- ile başlar).

const CIZGI_IKON = {
  palet: "M12 3a9 9 0 1 0 0 18c1.2 0 1.8-.8 1.8-1.7 0-1.3-1-1.5-1-2.6 0-.9.8-1.5 1.8-1.5H17a4 4 0 0 0 4-4c0-4.5-4-8.2-9-8.2M7.5 11.5h.01M10.5 7.5h.01M15 7.8h.01",
  cuzdan: "M20 8V6a2 2 0 0 0-2-2H5a2.5 2.5 0 0 0 0 5h15a1 1 0 0 1 1 1v8a2 2 0 0 1-2 2H5a2.5 2.5 0 0 1-2.5-2.5v-11M21 13h-5v3h5",
  pasta: "M10 3a9 9 0 1 0 11 11H10ZM14 2v8h8a9 9 0 0 0-8-8Z",
  takvim: "M4 5h16v16H4zM4 10h16M8 3v4m8-4v4M8 14h2m4 0h2M8 17h2",
  egilim: "M3 18l7-8 4 4 7-9m-6 0h6v6",
  katman: "m3 7 9-5 9 5-9 5zM3 12l9 5 9-5M3 17l9 5 9-5",
  grafik: "M3 3v17h18M7 16v-5m5 5V6m5 10V9",
  ruzgar: "M2 8h10a3 3 0 1 0-3-3M2 12h17a3 3 0 1 0-3-3M4 16h9a3 3 0 1 1-3 3",
  haber: "M5 4h16v14a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8h3v10M9 8h8m-8 4h8m-8 4h4",
  tutamac: "M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01",
  yukari: "m6 15 6-6 6 6",
  dikey_ok: "M12 3v18M7 8l5-5 5 5M7 16l5 5 5-5",
  yildiz: "m12 2 3 6.4 7 1-5 5 1.2 7L12 18l-6.2 3.4 1.2-7-5-5 7-1Z",
  goz: "M2 12q10-16 20 0-10 16-20 0Zm13 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z",
  ok: "M5 19 19 5M6 5h13v13",
  ok_asagi: "M5 5 19 19M19 6v13H6",
  bilgi: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 11v5m0-9v.5",
  ara: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6",
  izgara: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  zil: "M9 20q3 4 6 0M18 9a6 6 0 1 0-12 0c0 6-3 6-3 8h18c0-2-3-2-3-8m-6-7v1",
  nabiz: "M2 12h5l3-8 4 16 3-8h5",
  cubuk: "M3 19h4v-6H3zM10 19h4V5h-4zM17 19h4V9h-4z",
  kalp: "M2 12h5l2-4 4 8 2-4h7M4 9C3 3 9 1 12 6c3-5 9-3 8 3M5 15l7 6 7-6",
  kitap: "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14",
  dunya: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM3 12h18M12 3q-7 9 0 18 7-9 0-18Z",
  tumu: "M3 4h3v3H3zM10.5 4h3v3h-3zM18 4h3v3h-3zM3 11h3v3H3zM10.5 11h3v3h-3zM18 11h3v3h-3zM3 18h3v3H3zM10.5 18h3v3h-3zM18 18h3v3h-3z",
  sonraki: "m9 6 6 6-6 6",
  kapat: "M5 5l14 14M19 5 5 19",
  asagi: "m6 9 6 6 6-6",
  saat: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2",
  arti: "M12 5v14M5 12h14",
  eksi: "M5 12h14",
  buyut: "M9 3H3v6M15 3h6v6M9 21H3v-6M15 21h6v-6",
  kucult: "M3 9h6V3M21 9h-6V3M3 15h6v6M21 15h-6v6",
};
function cizgiIkon(ad, boy = 18) {
  return `<svg class="b-ikon" width="${boy}" height="${boy}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"
    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${CIZGI_IKON[ad]}"/></svg>`;
}

// Bütün sayfalar tek yerde: ilk dördü alt menüde, hepsi "Tümü" penceresinde. Yeni sayfa buraya da eklenir.
// Bildirim'in alt menüdeki yerine Favoriler geldi (kullanıcının isteği, 25 Aralık 2026); Bildirim "Tümü"nde ve üst şeritteki zilde.
const SAYFALAR = [
  ["hesap.html", "Hesap", "cuzdan"], ["index.html", "Panel", "izgara"], ["favoriler.html", "Favoriler", "yildiz"], ["abd.html", "ABD", "dunya"],
  ["bildirim.html", "Bildirim", "zil"], ["takvim.html", "Takvim", "takvim"], ["gostergeler.html", "Göstergeler", "nabiz"], ["sirala.html", "Sıralama", "cubuk"],
  ["dogruluk.html", "Veri sağlığı", "kalp"], ["finbo.html", "Finbosoft", "pasta"], ["sozluk.html", "Sözlük", "kitap"],
];
const acikSayfa = () => location.pathname.split("/").pop() || "hesap.html";
const sayfaBaglantisi = ([adres, ad, ikon], boy = 19) => `<a href="${adres}"${adres === acikSayfa() ? ' class="secili" aria-current="page"' : ""}>${cizgiIkon(ikon, boy)}<span>${ad}</span></a>`;

// Küçük grafik (eksensiz çizgi). Üçten az değer varsa kesikli çizgi: yeni açılan hesapta uydurma eğri çizilmez.
let miniEgriNo = 0;
function miniEgri(degerler, renk, { dolgu = true, kalin = 2 } = {}) {
  const d = (degerler || []).filter((x) => x !== null && x !== undefined);
  if (d.length < 3) return `<span class="b-egri b-egri-bos" style="--c:${renk}"><i></i></span>`;
  const en = Math.min(...d), cok = Math.max(...d), pay = (cok - en) || 1;
  const x = (i) => (i / (d.length - 1)) * 100, y = (v) => 36 - ((v - en) / pay) * 32;
  const yol = d.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(2)} ${y(v).toFixed(2)}`).join("");
  const id = `mini-egri-${++miniEgriNo}`;
  return `<span class="b-egri" style="--c:${renk}"><svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">
      ${dolgu ? `<defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop stop-color="${renk}" stop-opacity=".3"/><stop offset="1" stop-color="${renk}" stop-opacity="0"/></linearGradient></defs>
        <path d="${yol}L100 40L0 40Z" fill="url(#${id})"/>` : ""}
      <path d="${yol}" fill="none" stroke="${renk}" stroke-width="${kalin}" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round"/></svg>
    <i style="top:${(y(d[d.length - 1]) / 40) * 100}%"></i></span>`;
}
// Ana kartlardaki ince eğriler (yalnız süs)
function susDalga() {
  return `<svg class="b-dalga" viewBox="0 0 600 216" preserveAspectRatio="none" aria-hidden="true">${Array.from({ length: 25 }, (_, i) =>
    `<path d="M${115 + i * 6},231 Q${314 - i * 5},${-45 + i * 10} ${407 + i * 5},${98 - i * 5} T650,${-110 + i * 6}"/>`).join("")}</svg>`;
}

// Üst şerit: logo, sayfa adı, endeksler, arama, tarih, bildirim. Endeksler kullanıcının seçimi (25 Aralık 2026): BIST 30, BIST 100 ve
// Banka; ABD kısmında (ABD sayfası ve ABD kodlarının sayfaları) BIST 30 ve üç ABD endeksi. Favoriler'deki Piyasa kartları da ikincisidir.
const SERIT_KODLARI = ["XU030", "XU100", "XBANK"], ABD_SERIT_KODLARI = ["XU030", "SPX", "NDX", "DJI"];
// Sayfa açılırken aynı adres bir kez istenir (üst şerit, arama ve sayfanın kendisi paylaşır). taze: yeniden iste. Başarısız istek
// saklanmaz, sonraki çağrı yeniden dener.
function paylasilanIstek(adres) {
  let soz = null;
  return (taze = false) => {
    if (soz && !taze) return soz;
    const yeni = getir(adres);
    soz = yeni;
    yeni.catch(() => { if (soz === yeni) soz = null; });
    return yeni;
  };
}
const ozetGetir = paylasilanIstek("/api/ozet"), abdGetir = paylasilanIstek("/api/abd");
const abdListesi = (a) => [...(a?.endeksler || []), ...(a?.etfler || []), ...(a?.hisseler || [])];
function fiyatAni(e) {                          // verinin güncelliği: kapanmış gün mü, gün içi mi (ABD'de New York saatine göre)
  const k = barKapanisi(e?.zaman, "4h");
  if (!k) return "";
  const [, ay, gun] = String(e.zaman).slice(0, 10).split("-");
  if (abdMi(e) ? abdBarNotu(e.sinyal?.["1d"], "1d") : Date.now() < k.getTime()) return abdMi(e) ? "gün içi" : "15 dk gecikmeli";
  return `${Number(gun)} ${AY_KISA[Number(ay) - 1]} kapanışı`;
}
// Verilen endeksler, o sırayla. BIST ya da ABD tarafı alınamazsa öbürü yine gelir.
const endeksleriGetir = (kodlar) => Promise.allSettled([ozetGetir(), kodlar.includes("SPX") ? abdGetir() : null]).then((l) => {
  const hepsi = l.flatMap((s) => [...(s.value?.endeksler || []), ...(s.value?.sektorler || [])]);
  return kodlar.map((k) => hepsi.find((e) => e.kod === k)).filter((e) => e && e.fiyat);
});
async function abdKisminda() {
  if (acikSayfa() !== "hisse.html") return acikSayfa() === "abd.html";
  const kod = (new URLSearchParams(location.search).get("kod") || "").toUpperCase();
  const a = await abdGetir().catch(() => null);
  return abdListesi(a).some((e) => e.kod === kod);
}
function ustSeritKur() {
  const logo = document.querySelector("header.ust .logo");
  if (!logo || document.getElementById("b-serit")) return;
  const ad = (SAYFALAR.find(([h]) => h === acikSayfa()) || [])[1] || "Hisse";
  const b = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "numeric", year: "numeric", timeZone: "Europe/Istanbul" })
    .formatToParts(new Date()).reduce((t, p) => ({ ...t, [p.type]: p.value }), {});
  // Logodan hemen sonraya eklenir, başlık baştan yazılmaz: telefon kopyasının "Çıkış yap" düğmesi (yayin.js) yerinde kalır
  logo.insertAdjacentHTML("afterend", `<span class="b-sayfa-adi">${ad}</span>
    <div class="b-serit" id="b-serit" role="group" aria-label="Piyasa özeti"></div>
    <div class="b-sag"><span class="b-an" id="b-an"></span>
      <button type="button" class="b-ara-dugme" data-pencere="ara" aria-label="Sayfa ya da hisse ara" title="Sayfa ya da hisse ara (Ctrl K)">${cizgiIkon("ara", 17)}<span>Sayfa veya hisse ara</span><kbd>Ctrl K</kbd></button>
      <a class="b-tarih" href="takvim.html" title="Takvim">${cizgiIkon("takvim", 16)}<span>${b.day} ${AY_KISA[b.month - 1]} ${b.year}</span></a>
      <a class="b-zil" href="bildirim.html" aria-label="Bildirim">${cizgiIkon("zil", 19)}</a></div>`);
  abdKisminda().then((abd) => endeksleriGetir(abd ? ABD_SERIT_KODLARI : SERIT_KODLARI)).then((ogeler) => {
    document.getElementById("b-serit").innerHTML = ogeler.map((e) => `<a href="hisse.html?kod=${encodeURIComponent(e.kod)}"
        title="${kacis(e.ad)}: ${kacis(fiyatAni(e))}"><span>${kacis(e.ad)}</span>
        <b>${sayi(e.fiyat)}</b><em class="${yonSinifi(e.degisim)}">${yuzde(e.degisim)}</em></a>`).join("")
      || '<span class="soluk kucuk">Piyasa verisi alınamadı</span>';
    const bist = ogeler.find((e) => !abdMi(e));                                    // ABD'nin saati üstüne gelince yazar
    document.getElementById("b-an").textContent = bist ? `BIST ${fiyatAni(bist)}` : "";
  }).catch((e) => {
    console.error(e);
    document.getElementById("b-serit").innerHTML = '<span class="soluk kucuk">Piyasa verisi alınamadı</span>';
  });
}

// Alt menü (bütün genişliklerde): Hesap, Panel, Favoriler, ABD, Tümü
function altMenuKur() {
  if (document.querySelector(".b-dok")) return;
  const ana = SAYFALAR.slice(0, 4);
  const digeri = SAYFALAR.slice(4).some(([h]) => h === acikSayfa());
  document.body.insertAdjacentHTML("beforeend", `<nav class="b-dok" aria-label="Ana menü"><div>${ana.map((s) => sayfaBaglantisi(s, 20)).join("")}
      <button type="button" data-pencere="tumu" aria-haspopup="dialog"${digeri ? ' class="secili"' : ""}>${cizgiIkon("tumu", 19)}<span>Tümü</span></button></div></nav>
    <dialog class="b-pencere" id="b-pencere"></dialog>`);
  const p = document.getElementById("b-pencere");
  p.addEventListener("click", (e) => { if (e.target === p || e.target.closest(".b-kapat")) p.close(); });
  document.addEventListener("click", (e) => {
    const d = e.target.closest("[data-pencere]");
    if (d) pencereAc(d.dataset.pencere);
  });
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); pencereAc("ara"); }
  });
  // Bildirim rozeti: yalnız son 24 saatte tetiklenen fiyat alarmı varsa
  getir("/api/alarmlar").then((a) => {
    const yeni = (a.tetiklenen || []).filter((x) => x.tetik_zaman && Date.now() - new Date(x.tetik_zaman) < 864e5).length;
    if (yeni) document.querySelector(".b-zil")?.insertAdjacentHTML("beforeend", `<u title="Son 24 saatte tetiklenen alarm">${yeni}</u>`);
  }).catch(() => {});
}

let aramaKodlari = null;
async function aramaListesi() {
  if (aramaKodlari) return aramaKodlari;
  const [o, e, a] = await Promise.allSettled([ozetGetir(), getir("/api/evren"), abdGetir()]);
  const l = new Map();
  const ekle = (x, not) => { if (x?.kod && !l.has(x.kod)) l.set(x.kod, { kod: x.kod, ad: x.ad || "", not }); };
  (o.value?.endeksler || []).forEach((x) => ekle(x, "Endeks"));
  (o.value?.hisseler || []).forEach((x) => ekle(x, "Takip listem"));
  abdListesi(a.value).forEach((x) => ekle(x, "ABD"));
  // Telefon kopyasında takip dışı BIST hisselerinin sayfası yok: orada aranınca boş sayfaya götürmesin
  if (e.value && !window.kediYayin) e.value.forEach((x) => ekle(x, "BIST 100"));
  const liste = [...l.values()];
  if ([o, e, a].every((s) => s.status === "fulfilled")) aramaKodlari = liste;      // eksik liste saklanmaz, sonraki açılışta yeniden denenir
  return liste;
}
function pencereAc(tur) {
  const p = document.getElementById("b-pencere");
  if (!p || p.open || document.querySelector("dialog[open]")) return;
  const kapat = `<button type="button" class="b-kapat" aria-label="Kapat">${cizgiIkon("kapat", 18)}</button>`;
  if (tur === "tumu") {
    p.innerHTML = `<div class="b-pencere-ust"><b>Tüm sayfalar</b>${kapat}</div>
      <div class="b-sayfalar">${SAYFALAR.map((s) => sayfaBaglantisi(s)).join("")}<button type="button" id="b-hisse-ara">${cizgiIkon("ara", 19)}<span>Hisse ara</span></button></div>`;
    p.setAttribute("aria-label", "Tüm sayfalar");
    p.onkeydown = null;
    p.showModal();
    p.querySelector("#b-hisse-ara").onclick = () => { p.close(); pencereAc("ara"); };
    return;
  }
  p.innerHTML = `<div class="b-pencere-ust"><b>Hızlı arama</b>${kapat}</div>
    <label class="b-ara-kutu">${cizgiIkon("ara", 18)}<input type="search" placeholder="Hisse kodu, şirket ya da sayfa adı" autocomplete="off" aria-label="Ara"></label>
    <div class="b-sonuclar" aria-live="polite"></div>`;
  p.setAttribute("aria-label", "Hızlı arama");
  p.showModal();
  const kutu = p.querySelector("input"), alan = p.querySelector(".b-sonuclar");
  kutu.focus();
  const yaz = async () => {
    const q = kutu.value;
    const l = await aramaListesi();
    if (q !== kutu.value) return;
    const sade = aramaSade(q);
    const s = SAYFALAR.filter(([, ad]) => aramaUyar(q, ad)).map((x) => sayfaBaglantisi(x));
    // Kodu yazılanla başlayanlar önce; kutu boşken takip listesi
    const h = l.filter((x) => (sade ? aramaUyar(q, x.kod, x.ad) : x.not === "Takip listem"))
      .sort((a, b) => aramaSade(b.kod).startsWith(sade) - aramaSade(a.kod).startsWith(sade)).slice(0, 8)
      .map((x) => `<a href="hisse.html?kod=${encodeURIComponent(x.kod)}"><b>${kacis(x.kod)}</b><span>${kacis(x.ad)}</span><em>${x.not}</em></a>`);
    alan.innerHTML = (sade ? [...h, ...s] : h).join("") || '<p class="soluk">Eşleşme yok.</p>';
  };
  kutu.addEventListener("input", yaz);
  p.onkeydown = (e) => {
    const l = [...alan.querySelectorAll("a")], i = l.indexOf(document.activeElement);
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      (l[i + (e.key === "ArrowDown" ? 1 : -1)] || (e.key === "ArrowUp" ? kutu : l[0]))?.focus();
    } else if (e.key === "Enter" && document.activeElement === kutu && l[0]) { e.preventDefault(); location.href = l[0].href; }
  };
  yaz();
}

// TradingView etiketinin sırası (iyiden kötüye) ve tabloların sayfa düğmeleri: Panel takip listesi ve ABD listeleri
const SINYAL_SIRASI = { "GÜÇLÜ AL": 0, "AL": 1, "TUT": 2, "SAT": 3, "GÜÇLÜ SAT": 4 };
const sinyalSirasi = (s) => SINYAL_SIRASI[s?.etiket] ?? 5;
const sayfaDugmeleri = (sayi, secili) => (sayi < 2 ? "" : Array.from({ length: sayi }, (_, i) => i + 1).map((s) =>
  `<button type="button" data-sayfa="${s}"${s === secili ? ' class="secili" aria-current="page"' : ""}>${s}. sayfa</button>`).join(""));

// Tabloların sırası ve satırı: Panel, ABD ve Favoriler sayfaları birlikte kullanır.
// TradingView sinyal sırası (karar puanı eşitse ya da yoksa): GÜÇLÜ AL en üstte, GÜÇLÜ SAT en altta. Önce 4 saatlik
// sinyal, eşitse günlük sinyal, o da eşitse 4 saatlik puan (yüksek önce); sinyali olmayan en sonda (sinyalSirasi: ortak.js).
function sinyaleGore(a, b) {
  return sinyalSirasi(a.sinyal["4h"]) - sinyalSirasi(b.sinyal["4h"])
    || sinyalSirasi(a.sinyal["1d"]) - sinyalSirasi(b.sinyal["1d"])
    || (b.sinyal["4h"]?.puan ?? -9) - (a.sinyal["4h"]?.puan ?? -9);
}

// Takip listesi karar puanına göre (kullanıcının isteği, 15 Aralık 2026): en iyi puan, GÜÇLÜ AL en üstte. Ölçü hesabın alım
// koşulundaki gibi günlük ve 4 saatlik karar puanının ortalaması (biri yoksa öbürü); eşitse günlük puan, o da eşitse
// TradingView sinyali. Puanı olmayan en sonda. Eşitlerde takip listesindeki sıra korunur.
function kararOrtalamasi(h) {
  const p = ["1d", "4h"].map((z) => h.konsey?.[z]?.kedi_puan).filter((x) => x !== null && x !== undefined);
  return p.length ? p.reduce((a, b) => a + b, 0) / p.length : null;
}
function kararaGore(a, b) {
  const pa = kararOrtalamasi(a), pb = kararOrtalamasi(b);
  if (pa === null || pb === null) return (pa === null) - (pb === null) || sinyaleGore(a, b);
  return pb - pa || (b.konsey["1d"]?.kedi_puan ?? -9) - (a.konsey["1d"]?.kedi_puan ?? -9) || sinyaleGore(a, b);
}

// ABD listelerinin sırası: günlük ve 4 saatlik TradingView sinyali birlikte, iyiden kötüye; biri yoksa öbürü sayılır, ikisi de yoksa en sonda.
const ikisininOrtalamasi = (e, olcu) => {
  const l = ["1d", "4h"].map((z) => e.sinyal[z]).filter((s) => s?.etiket).map(olcu);
  return l.length ? l.reduce((t, x) => t + x, 0) / l.length : null;
};
function iyidenKotuye(a, b) {
  const sira = (e) => ikisininOrtalamasi(e, sinyalSirasi) ?? 9, puan = (e) => ikisininOrtalamasi(e, (s) => s.puan ?? 0) ?? 0;
  return sira(a) - sira(b) || puan(b) - puan(a);
}

function abdSatiri(e, sira = 0, sonHucre = "") {
  const hazir = e.sinyal["4h"] || e.sinyal["1d"];
  return `
    <tr class="tik${sira % 2 ? " cift" : ""}" data-kod="${kacis(e.kod)}" tabindex="0" title="${kacis(e.aciklama ? `${e.ad}: ${e.aciklama}` : `${e.ad}: grafiği ve göstergeleri aç`)}">
      <td>${favoriDugmesi(e.kod)}<b>${kacis(e.kod)}</b> <span class="soluk kucuk abd-ad">${kacis(e.ad)}</span></td>
      <td>${e.konu ? konuEtiketi(e.konu, e.konu_no) : '<span class="soluk">–</span>'}</td>
      <td class="sag">${sayi(e.fiyat)} <span class="soluk kucuk">${kacis(e.para || "USD")}</span></td>
      <td class="sag ${yonSinifi(e.degisim)}">${yuzde(e.degisim)}</td>
      ${hazir ? `<td>${rozet(e.sinyal["4h"])}</td><td>${rozet(e.sinyal["1d"])}</td>` : '<td colspan="2" class="soluk">Sinyal hesaplanmadı</td>'}
      ${seviyeHucresi(e.seviyeler, e.fiyat)}
      <td class="soluk kucuk">${zamanMetni(e.zaman)}${abdGunIci(e)}</td>${sonHucre}
    </tr>`;
}

function satirlariBagla(govde) {
  govde.querySelectorAll("tr.tik").forEach((tr) => {
    const ac = () => { location.href = `hisse.html?kod=${encodeURIComponent(tr.dataset.kod)}`; };
    tr.addEventListener("click", (e) => { if (!e.target.closest("button")) ac(); });          // yıldız düğmesi sayfayı açmasın
    tr.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target === tr) ac(); });
  });
}

// Sayfalı tablo: aynı anda en çok LISTE_BOYU satır (kullanıcının isteği, 25 Aralık 2026: uzun listeler açık durmasın). Sayfada <tur>-liste
// (tbody) ve <tur>-sayfalama kutuları bulunur; satir(öğe, sıra) satırın HTML'i, bos liste boşken yazılan metin.
const LISTE_BOYU = 10;
function sayfaliListe(tur, satir) {
  const govde = document.getElementById(`${tur}-liste`), kutu = document.getElementById(`${tur}-sayfalama`);
  let liste = [], bosMetin = "";
  const tablo = {
    sayfa: 1,
    yaz(yeni, bos = "") {
      [liste, bosMetin] = [yeni, bos];
      const sayfaSayisi = Math.max(1, Math.ceil(liste.length / LISTE_BOYU));
      tablo.sayfa = Math.min(tablo.sayfa, sayfaSayisi);
      const bas = (tablo.sayfa - 1) * LISTE_BOYU, gorunen = liste.slice(bas, bas + LISTE_BOYU);
      govde.innerHTML = gorunen.map((e, i) => satir(e, i)).join("") || `<tr><td colspan="8" class="soluk">${bosMetin}</td></tr>`;
      satirlariBagla(govde);
      kutu.hidden = sayfaSayisi < 2;
      kutu.innerHTML = `${sayfaDugmeleri(sayfaSayisi, tablo.sayfa)}<span class="soluk kucuk">${bas + 1}–${bas + gorunen.length} / ${liste.length}</span>`;
    },
  };
  kutu.addEventListener("click", (e) => {
    const d = e.target.closest("button[data-sayfa]");
    if (!d) return;
    tablo.sayfa = Number(d.dataset.sayfa);
    tablo.yaz(liste, bosMetin);
    kutu.querySelector("[aria-current]")?.focus({ preventScroll: true });          // düğmeler yeniden çizildi: odak kaybolmasın
    const bolum = govde.closest("section");
    if (bolum.getBoundingClientRect().top < 0) bolum.scrollIntoView({ block: "start" });
  });
  return tablo;
}

// Favori yıldızı (kullanıcının isteği, 25 Aralık 2026): Panel ve ABD tablolarında kodun solunda, hisse sayfasının başlığında yazılı.
// Liste veritabanında (cekirdek/favori.py). Liste alınana dek (ya da alınamazsa) ve telefon kopyasında yıldız görünmez.
let favoriler = new Set(), favoriSozu = null;
const favoriGetir = () => (favoriSozu ||= getir("/api/favoriler").then((f) => {
  favoriler = new Set(Object.values(f).flat().map((x) => x.kod));
  document.documentElement.classList.add("favori-acik");
  favorileriBoya();
  return f;
}));
function favoriDurumu(d) {
  const secili = favoriler.has(d.dataset.favori), ne = secili ? "Favorilerden çıkar" : "Favorilere ekle";
  d.setAttribute("aria-pressed", secili);
  d.setAttribute("aria-label", `${d.dataset.favori}: ${ne}`);
  d.title = ne;
  const yazi = d.querySelector("span");
  if (yazi) yazi.textContent = secili ? "Favorilerde" : "Favorilere ekle";
}
const favorileriBoya = () => document.querySelectorAll("button[data-favori]").forEach(favoriDurumu);
function favoriDugmesi(kod, yazili = false) {
  favoriGetir().catch(() => {});
  const d = document.createElement("button");
  d.type = "button";
  d.className = `favori-yildiz${yazili ? " yazili" : ""}`;
  d.dataset.favori = kod;
  d.innerHTML = cizgiIkon("yildiz", yazili ? 17 : 16) + (yazili ? "<span></span>" : "");
  favoriDurumu(d);
  return d.outerHTML;
}
document.addEventListener("click", async (e) => {
  const d = e.target.closest("button[data-favori]");
  if (!d) return;
  const kod = d.dataset.favori, ekle = !favoriler.has(kod);
  try {
    await getir(`/api/favoriler/${encodeURIComponent(kod)}`, { method: ekle ? "POST" : "DELETE" });
  } catch {
    d.title = "Kaydedilemedi, yeniden dene";
    return;
  }
  favoriler[ekle ? "add" : "delete"](kod);
  favorileriBoya();
  document.dispatchEvent(new CustomEvent("favori-degisti"));
});

// Bölüm başlıklarının çizgi ikonları (başlığın metnine göre; eşleşmeyen "bilgi" ikonu alır)
const BASLIK_IKONLARI = [[/^Ay ay/, "takvim"], [/^Sıradaki emirler/, "saat"], [/^Gölge/, "katman"], [/^Hesaplar nasıl|sınanması|sınama/i, "grafik"],
  [/^Faiz, altın/, "nabiz"], [/^Kurallar/, "kitap"], [/^Piyasa rüzgârı/, "ruzgar"], [/^Piyasa gündemi|özetler/, "haber"], [/^Piyasa$/, "grafik"],
  [/^Takip listem|rozetleri/, "yildiz"], [/^Sektör|^BIST\b|sıralaması|hisseleri/, "cubuk"], [/tarihler/, "takvim"], [/alarm|Bildirim ayar|Tetiklenen/i, "zil"],
  [/Destek/, "egilim"], [/Gösterge|göstergeler/, "nabiz"], [/^Veri sağlığı/, "kalp"], [/işler/, "saat"], [/^Sözlük/, "kitap"], [/^Tema$/, "palet"], [/^ABD endeks/, "dunya"],
  [/ETF/, "katman"], [/^Ağırlık|Değerleme/, "pasta"], [/kıyas|sırası/, "cubuk"], [/kanıt/, "grafik"], [/Faiz/, "ruzgar"]];
function baslikIkonlari() {
  document.querySelectorAll("main h2:not([data-ikonlu])").forEach((h) => {
    const metin = h.textContent.trim();
    if (!metin) return;
    h.dataset.ikonlu = "1";
    h.insertAdjacentHTML("afterbegin", cizgiIkon((BASLIK_IKONLARI.find(([d]) => d.test(metin)) || [])[1] || "bilgi", 19));
  });
}

let erisimZamanlayici = null;
new MutationObserver(() => {
  clearTimeout(erisimZamanlayici);
  erisimZamanlayici = setTimeout(() => { erisilebilirlikKur(); baslikIkonlari(); }, 80);
}).observe(document.documentElement, { childList: true, subtree: true });
document.addEventListener("DOMContentLoaded", () => {
  erisilebilirlikKur();
  ustSeritKur();
  altMenuKur();
  baslikIkonlari();
  acilirBolumleriKur();
});
