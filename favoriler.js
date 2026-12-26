// Favoriler sayfası (kullanıcının isteği, 25 Aralık 2026): yıldızlanan BIST hisseleri, ABD hisseleri ve ABD ETF'leri; üstte dört endeksin
// kartı. Satırlar Panel ve ABD sekmesindeki gibi; sıra kullanıcının elle verdiği sıra (oklarla ya da sürükleyerek), yeni eklenen en altta.
// BIST'te Direnç / Destek'in solunda Fiyat skoru (kullanıcının isteği, 25 Aralık 2026): değerlemedeki skor, yani Finbosoft'unki.

const TV_BASLIKLARI = `<th title="TradingView Teknik Derecelendirme, 4 saatlik">TradingView 4s</th>
  <th title="TradingView Teknik Derecelendirme, günlük">TradingView günlük</th>`;
const SON_BASLIKLAR = `<th class="sag" title="Üst satır: fiyatın üstündeki en yakın direnç (R). Alt satır: fiyatın altındaki en yakın destek (D). Üstüne gelince 3'er seviye">Direnç / Destek</th>
  <th class="soluk">Son bar</th><th class="sira-hucre">Sırala</th>`;
const abdBasliklari = (ad) => `<th>${ad}</th><th>Konu</th><th class="sag">Fiyat</th><th class="sag">Günlük</th>${TV_BASLIKLARI}${SON_BASLIKLAR}`;

function bistSatiri(h, sira = 0) {
  const hazir = h.sinyal["4h"] || h.sinyal["1d"];
  return `
    <tr class="tik${sira % 2 ? " cift" : ""}" data-kod="${kacis(h.kod)}" tabindex="0" title="${kacis(h.ad || h.kod)}: grafiği ve göstergeleri aç">
      <td>${favoriDugmesi(h.kod)}<b>${kacis(h.kod)}</b> <span class="soluk kucuk abd-ad">${kacis(h.ad && h.ad !== h.kod ? h.ad : "")}</span></td>
      <td class="sag">${sayi(h.fiyat)} <span class="soluk kucuk">TL</span></td>
      <td class="sag ${yonSinifi(h.degisim)}">${yuzde(h.degisim)}</td>
      ${hazir ? `<td class="karar-hucre">${kararPuaniHtml(h.konsey, false, h.grup === "emtia")}</td><td>${rozet(h.sinyal["4h"])}</td><td>${rozet(h.sinyal["1d"])}</td>`
        : '<td colspan="3" class="yukleniyor">Veri çekiliyor…</td>'}
      <td>${fiyatSkoruRozeti(h.degerleme)}</td>
      ${seviyeHucresi(h.seviyeler, h.fiyat)}
      <td class="soluk kucuk">${zamanMetni(h.zaman)}</td>${siraHucresi("bist", h.kod)}
    </tr>`;
}

// Elle sıralama düğmeleri: bir yukarı, bir aşağı, sürükleme tutamacı. Telefon kopyasında ve tek satırlık bölümde görünmez.
function siraHucresi(tur, kod) {
  const { liste } = BOLUMLER.find((b) => b.tur === tur), i = liste.findIndex((e) => e.kod === kod);
  const ok = (yon, ad, ikon, son) => `<button type="button" data-tasi="${yon}" aria-label="${kacis(kod)}: ${ad} taşı" title="${ad} taşı"${son ? " disabled" : ""}>${cizgiIkon(ikon, 16)}</button>`;
  return `<td class="sira-hucre"><div>${ok(-1, "Yukarı", "yukari", i === 0)}${ok(1, "Aşağı", "asagi", i === liste.length - 1)}<button type="button" class="sira-tut" tabindex="-1" aria-hidden="true" title="Sürükleyerek taşı">${cizgiIkon("tutamac", 16)}</button></div></td>`;
}
const abdFavorisi = (tur) => (e, i) => abdSatiri(e, i, siraHucresi(tur, e.kod));

// tur → API'deki alan ve öğe kimliklerinin başı
const BOLUMLER = [
  { tur: "bist", ad: "BIST", renk: "vurgu", satir: bistSatiri, nerede: '<a href="index.html" class="abd-baglanti">Panel</a>\'deki takip listende',
    basliklar: `<th>Hisse</th><th class="sag">Fiyat</th><th class="sag">Günlük</th><th title="${kacis(KARAR_ACIKLAMA)}">Karar puanı</th>${TV_BASLIKLARI}
      <th title="Finbosoft'un fiyat skoru: 0 ucuz … 100 pahalı. Alım satım kararına girmez.">Fiyat skoru</th>${SON_BASLIKLAR}` },
  { tur: "abd", ad: "ABD hisseleri", renk: "camgobegi", satir: abdFavorisi("abd"), nerede: '<a href="abd.html" class="abd-baglanti">ABD</a> sayfasındaki listede',
    basliklar: abdBasliklari("Hisse") },
  { tur: "etf", ad: "ABD ETF'leri", renk: "turkuaz", satir: abdFavorisi("etf"), nerede: '<a href="abd.html" class="abd-baglanti">ABD</a> sayfasındaki listede',
    basliklar: abdBasliklari("ETF") },
];

document.getElementById("favori-bolumler").innerHTML = BOLUMLER.map((b) => `
  <section data-renk="${b.renk}" data-tur="${b.tur}">
    <div class="bolum-baslik"><h2>${b.ad} <span id="${b.tur}-sayi" class="takip-sayi"></span></h2></div>
    <div class="tablo-kutu" id="${b.tur}-kutu" hidden><table class="abd-tablo"><thead><tr>${b.basliklar}</tr></thead><tbody id="${b.tur}-liste"></tbody></table></div>
    <div id="${b.tur}-sayfalama" class="sayfalama" role="group" aria-label="${b.ad} sayfaları" hidden></div>
    <p id="${b.tur}-bos" class="favori-bos" hidden>${cizgiIkon("yildiz", 20)}<span>Henüz favori yok. Eklemek için ${b.nerede} ya da ${b.tur === "etf" ? "ETF'nin" : "hissenin"} kendi sayfasında yıldıza bas.</span></p>
  </section>`).join("");
for (const b of BOLUMLER) [b.liste, b.tablo] = [[], sayfaliListe(b.tur, b.satir)];
let kayit = Promise.resolve();      // sıra kayıtları birbirini beklesin: en son verilen sıra kalır

async function yukle(ilk = false) {
  const durum = document.getElementById("durum");
  let f;
  await kayit;
  try {
    f = await (ilk ? favoriGetir() : getir("/api/favoriler"));
  } catch (e) {
    durum.hidden = false;
    durum.textContent = `Favoriler alınamadı: ${e.message}`;
    return;
  }
  durum.hidden = true;
  for (const b of BOLUMLER) {
    const liste = b.liste = f[b.tur] || [], tablo = document.querySelector(`#${b.tur}-kutu table`);
    document.getElementById(`${b.tur}-sayi`).textContent = liste.length || "";
    document.getElementById(`${b.tur}-kutu`).hidden = !liste.length;
    document.getElementById(`${b.tur}-bos`).hidden = !!liste.length;
    if (b.tur !== "bist") tablo.classList.toggle("konusuz", !liste.some((e) => e.konu));      // boş Konu sütunu gizli
    tablo.classList.toggle("sirali", !window.kediYayin && liste.length > 1 && liste.every((e) => e.favori_sira));      // eski API yanıtında alan yok
    b.tablo.yaz(liste);
  }
}

// Satırları yeni sırasıyla yazar; yeri değişen satır eski yerinden yenisine kayar, taşınan üstte (kullanıcının isteği, 25 Aralık 2026).
function kayarakYaz(b, tasinan) {
  const govde = document.getElementById(`${b.tur}-liste`);
  const yerler = () => { const ust = govde.getBoundingClientRect().top; return new Map([...govde.children].map((x) => [x.dataset.kod, x.getBoundingClientRect().top - ust])); };
  const eski = yerler();
  b.tablo.yaz(b.liste);
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const yeni = yerler();
  for (const x of govde.children) {
    const fark = eski.get(x.dataset.kod) - yeni.get(x.dataset.kod);                // öbür sayfadan gelen satırın eski yeri yok
    if (!fark) continue;
    if (x.dataset.kod === tasinan) x.classList.add("tasiniyor");
    x.animate([{ transform: `translateY(${fark}px)` }, { transform: "none" }], { duration: 240, easing: "cubic-bezier(.2, .8, .2, 1)" })
      .finished.then(() => x.classList.remove("tasiniyor"), () => {});
  }
}

// Elle sıralama: ekranda hemen değişir, sonra kaydedilir; kaydedilemezse kayıtlı sıraya dönülür.
function siraKaydet(b, tasinan) {
  kayarakYaz(b, tasinan);
  const kodlar = b.liste.map((e) => e.kod);
  kayit = kayit.then(() => getir("/api/favoriler", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kodlar }) }))
    .catch(() => setTimeout(async () => {
      await yukle();
      const durum = document.getElementById("durum");
      durum.hidden = false;
      durum.textContent = "Yeni sıra kaydedilemedi, yeniden dene.";
    }));
}
const bolumBul = (oge) => BOLUMLER.find((b) => b.tur === oge.closest("section").dataset.tur);

document.getElementById("favori-bolumler").addEventListener("click", (e) => {
  const d = e.target.closest("button[data-tasi]");
  if (!d) return;
  const b = bolumBul(d), { kod } = d.closest("tr").dataset;
  const i = b.liste.findIndex((x) => x.kod === kod), j = i + Number(d.dataset.tasi);
  if (!b.liste[j]) return;
  [b.liste[i], b.liste[j]] = [b.liste[j], b.liste[i]];
  b.tablo.sayfa = Math.floor(j / LISTE_BOYU) + 1;                                  // öbür sayfaya geçen satır görünsün
  siraKaydet(b, kod);
  const dugmeler = [...document.querySelectorAll(`#${b.tur}-liste tr[data-kod="${CSS.escape(kod)}"] [data-tasi]:not(:disabled)`)];
  (dugmeler.find((x) => x.dataset.tasi === d.dataset.tasi) || dugmeler[0])?.focus({ preventScroll: true });
});

// Tutamaçla sürükleme (fare ve dokunma): satır imleçle birlikte gider, kenarı komşusunun ortasını geçince komşu kayıp yer açar; bırakınca
// yerine oturur ve kaydedilir. Ekranın altına ya da üstüne yaklaşınca sayfa da kayar.
document.getElementById("favori-bolumler").addEventListener("pointerdown", (e) => {
  const tut = e.target.closest(".sira-tut");
  if (!tut || e.button) return;
  e.preventDefault();
  const b = bolumBul(tut), tr = tut.closest("tr"), govde = tr.parentElement, satirlar = [...govde.children], sira = satirlar.indexOf(tr);
  const kutu = () => govde.getBoundingClientRect(), ust = kutu().top;
  const yerler = satirlar.map((x) => { const k = x.getBoundingClientRect(); return { ust: k.top - ust, boy: k.height }; });
  const { ust: ilk, boy } = yerler[sira], tutulan = e.clientY - ust - ilk;         // imleç satırın neresinde
  let y = e.clientY, hedef = sira, kare = 0;
  const ciz = () => {
    const k = kutu(), konum = Math.max(0, Math.min(k.height - boy, y - tutulan - k.top));
    hedef = sira;
    yerler.forEach((r, i) => {
      const orta = r.ust + r.boy / 2;
      if (i < sira && konum < orta) hedef = Math.min(hedef, i);
      if (i > sira && konum + boy > orta) hedef = i;
    });
    satirlar.forEach((x, i) => {
      const kay = i === sira ? konum - ilk : i > sira && i <= hedef ? -boy : i < sira && i >= hedef ? boy : 0;
      x.style.transform = kay ? `translateY(${kay}px)` : "";
    });
  };
  const dongu = () => {
    if (!tr.isConnected) return;
    const k = kutu(), asagi = y - (innerHeight - 130), yukari = 130 - y;           // altta sabit menü, üstte şerit var
    if (asagi > 0 && y > e.clientY && k.bottom > innerHeight - 100) scrollBy({ top: Math.min(asagi / 6, 14), behavior: "instant" });
    else if (yukari > 0 && y < e.clientY && k.top < 110) scrollBy({ top: -Math.min(yukari / 6, 14), behavior: "instant" });
    ciz();
    kare = requestAnimationFrame(dongu);
  };
  const izle = (h) => { y = h.clientY; };
  tut.setPointerCapture(e.pointerId);
  tr.classList.add("tasiniyor");
  govde.classList.add("tasima");
  tut.addEventListener("pointermove", izle);
  tut.addEventListener("lostpointercapture", () => {
    cancelAnimationFrame(kare);
    tut.removeEventListener("pointermove", izle);
    govde.classList.remove("tasima");
    if (!tr.isConnected) return;                                                   // sürüklerken liste yenilendi
    ciz();
    const { kod } = tr.dataset, bas = (b.tablo.sayfa - 1) * LISTE_BOYU;
    if (hedef === sira) { kayarakYaz(b, kod); return; }
    b.liste.splice(bas + hedef, 0, ...b.liste.splice(bas + sira, 1));
    siraKaydet(b, kod);
  }, { once: true });
  dongu();
});

endeksleriGetir(ABD_SERIT_KODLARI).then((l) => {
  document.getElementById("endeksler").innerHTML = l.map(endeksKarti).join("");
  document.getElementById("piyasa-bolum").hidden = !l.length;
});
document.addEventListener("favori-degisti", () => yukle());
yukle(true);
