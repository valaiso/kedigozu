// Hisse sayfası: gerçek değer, fiyat skoru, analist konsensüsü, kalite skorları, faiz duyarlılığı ve makro etki.

const BILESEN_ADLARI = {
  tarihsel: "Tarihsel (kendi geçmişi)", sektorel: "Sektörel (eşlerine göre)", kalite: "Kaliteye göre (ÖK kârlılığı)",
  gercek_deger: "Gerçek değere göre", analist: "Analist hedefine göre",
};
const BILESEN_IPUCLARI = {
  tarihsel: "Çarpanların hissenin kendi geçmişindeki yüzdeliği",
  sektorel: "Çarpanların sektör eşleri arasındaki yüzdeliği; dar sektör az eşliyse geniş sektörle harmanlanır",
  kalite: "PD/DD, bütün XU100'de özsermaye kârlılığına göre beklenen PD/DD ile kıyaslanır (Damodaran regresyonu); açıklama gücü (R²) düşükse ağırlığı azalır",
  gercek_deger: "Fiyatın gerçek değere uzaklığı; güven orta ise güvenlik payı genişler (Morningstar yaklaşımı), güven düşükse (modeller uyuşmuyorsa) skora hiç katılmaz",
  analist: "Fiyatın kurum hedeflerine (kurum isabetine göre ağırlıklı medyan) göre primi; hedeflerin ölçülmüş iyimserliği düşülür (en az 3 kurum, 45 günden yeni). Analist hedefi fiyat skorunda yalnız burada sayılır, gerçek değere katılmaz; hedef revizyonları ayrıca karar puanında var",
};

function tl(x) { return x === null || x === undefined ? "–" : `${sayi(x, 2)} TL`; }

// Gerçek değer kartı (yöntem 2, 12 Aralık 2026). Tek bir "doğru fiyat" ve prim yüzdesi yazılmaz: yöntemin ölçülmüş hata payı
// kadar geniş bir aralık ve fiyatın o aralığa göre yeri gösterilir. Modeller uyuşmuyorsa hüküm verilmez.
const HUKUMLER = {
  altinda: ["Ucuz görünüyor", "al", "makul değer aralığının altında"],
  icinde: ["Makul", "tut", "makul değer aralığının içinde; aradaki fark yöntemin hata payından küçük"],
  ustunde: ["Pahalı görünüyor", "sat", "makul değer aralığının üstünde"],
  belirsiz: ["Belirsiz", "tut", ""],
};
const MODEL_KISA = {
  sektor: "Sektör eşleri", gecmis: "Kendi geçmişi", dcf: "Nakit akımı", gerekceli_pddd: "Gerekçeli PD/DD", graham: "Graham",
  nad: "Net aktif değer", artik_getiri: "Artık getiri", kurum: "Kurum hedefleri (bugünkü karşılığı)",
};

// Birleşime giren modeller ve karşılaştırma için kurum hedefleri; küçükten büyüğe
function modelNoktalari(d) {
  const ag = d.birlesim?.agirliklar || {};
  return Object.entries(d.modeller || {})
    .filter(([ad, m]) => m.deger > 0 && !m.alt_sinir && (ad in ag || m.karsilastirma))
    .map(([ad, m]) => ({ ad: MODEL_KISA[ad] || m.ad, deger: m.deger, kurum: ad === "kurum" }))
    .sort((a, b) => a.deger - b.deger);
}

// Logaritmik ölçek: 2 kat pahalı ile yarı fiyat ortaya eşit uzaklıkta durur
function degerSeridi(d) {
  const noktalar = modelNoktalari(d);
  const belirsiz = d.hukum === "belirsiz";
  const hepsi = [d.fiyat, ...noktalar.map((n) => n.deger), ...(belirsiz ? [] : [d.alt, d.ust])].filter((v) => v > 0);
  const lo = Math.log(Math.min(...hepsi) * 0.9), hi = Math.log(Math.max(...hepsi) * 1.1);
  const x = (v) => ((Math.log(v) - lo) / (hi - lo)) * 100;
  const fx = x(d.fiyat);
  return `<div class="deger-serit" role="img" aria-label="Fiyat ${sayi(d.fiyat, 2)} TL; ${noktalar.map((n) => `${n.ad} ${sayi(n.deger, 0)} TL`).join(", ")}">
      ${belirsiz ? "" : `<div class="bant" style="left:${x(d.alt)}%; width:${x(d.ust) - x(d.alt)}%" title="Makul değer aralığı ${sayi(d.alt, 0)}–${sayi(d.ust, 0)} TL"></div>`}
      ${noktalar.map((n) => `<span class="nokta${n.kurum ? " kurum" : ""}" style="left:${x(n.deger)}%" title="${kacis(n.ad)}: ${sayi(n.deger, 2)} TL"></span>`).join("")}
      <span class="fiyat-cizgi" style="left:${fx}%"></span>
      <span class="fiyat-etiket" style="left:${fx}%; transform:translateX(-${Math.min(100, Math.max(0, fx))}%)">Fiyat ${sayi(d.fiyat, 2)}</span>
    </div>
    <ul class="deger-modeller">${noktalar.map((n) => `<li><span class="nokta${n.kurum ? " kurum" : ""}"></span>${kacis(n.ad)} <b>${sayi(n.deger, n.deger < 100 ? 2 : 0)}</b></li>`).join("")}</ul>`;
}

function belirsizMetni(d) {
  const b = d.birlesim || {};
  const tlk = (x) => `${sayi(x, x < 100 ? 2 : 0)} TL`;
  const kurum = d.modeller?.kurum?.deger;
  if (b.guven_nedeni === "tek_model") return "Bu hissede yalnız bir değerleme modeli uygulanabiliyor; tek modelle hüküm verilmez.";
  if (b.guven_nedeni === "kurum" && kurum) return `Modeller ${tlk(b.en_dusuk_model)} ile ${tlk(b.en_yuksek_model)} arasında, ama kurum
    hedeflerinin bugünkü karşılığı ${tlk(kurum)}. Fark %40'tan büyük: geçmişe bakan modeller şirkete özgü bir durumu kaçırıyor olabilir.`;
  const n = modelNoktalari(d).filter((m) => !m.kurum);
  const en = b.en_dusuk_model ?? n[0]?.deger, ust = b.en_yuksek_model ?? n.at(-1)?.deger;
  return en && ust ? `Modeller uyuşmuyor: ${tlk(en)} ile ${tlk(ust)} arasında, ${sayi(ust / en, 1)} kat fark var. Bu dağılımdan tek bir değer
    çıkarmak yanıltıcı olur.` : "Modeller uyuşmuyor; tek bir değer çıkarmak yanıltıcı olur.";
}

// Sitenin kendi ölçümü: gerçek değer fiyatın yönünü tahmin etti mi? Kendi kaydı dolana kadar geçmişe dönük hesap.
function isabetOlcumu(i) {
  const t = (i?.genel?.tablo || []).filter((x) => x.ufuk === "3ay" && x.goreli_isabet != null);
  return t.find((x) => x.kaynak === "gercek_deger" && x.n >= 60) || t.find((x) => x.kaynak === "gecmis_model") || null;
}

function degerKarti(d, isabet) {
  if (!d?.baz) return `<div class="kart deger-ozet"><div class="baslik">Gerçek değer</div><p class="soluk">${kacis(d?.birlesim?.neden || "Hesaplanamadı")}</p></div>`;
  const o = isabetOlcumu(isabet);
  const kanitsiz = !o || o.goreli_isabet < 0.55;
  const [ad, sinif, yer] = HUKUMLER[d.hukum] || HUKUMLER.belirsiz;
  const belirsiz = d.hukum === "belirsiz" || !HUKUMLER[d.hukum];
  const olcum = o ? `Geçmişte 3 ay sonraki yönü ${yuzdeYaz(o.goreli_isabet * 100, 0, false)} oranında bildi (${sayi(o.n, 0)} ölçüm, XU100'e göre); yazı-tura ${yuzdeYaz(50, 0, false)}.` : "İsabeti henüz ölçülmedi.";
  return `<div class="kart deger-ozet">
    <div class="ust-satir"><span class="baslik">Gerçek değer${kanitsiz
      ? ` <span class="minirozet kanitsiz" title="${kacis(olcum)} Karar puanına ve hesapların alım satımına girmez.">tahmin gücü kanıtsız</span>` : ""}</span>
      <span class="soluk kucuk" title="Güven, modellerin birbirine ve kurum hedeflerinin bugünkü karşılığına yakınlığıdır">${d.birlesim?.uygulanan ?? "?"} model · güven ${kacis(d.guven_adi)}</span></div>
    <div class="deger-hukum"><span class="rozet ${sinif}">${ad}</span>
      ${belirsiz ? "" : `<b>${sayi(d.alt, d.alt < 100 ? 1 : 0)}–${sayi(d.ust, d.ust < 100 ? 1 : 0)} TL</b> <span class="soluk kucuk">makul değer aralığı</span>`}</div>
    <p class="deger-aciklama">${belirsiz ? belirsizMetni(d) : `Fiyat ${sayi(d.fiyat, 2)} TL, ${yer}.`}</p>
    ${degerSeridi(d)}
    ${d.ek?.cekirdek_kar?.uyari ? `<p class="uyari kucuk">${kacis(d.ek.cekirdek_kar.uyari)}</p>` : ""}
    <p class="not">${olcum} Karar puanına ve hesapların alım satımına girmez.</p>
  </div>`;
}

function skorKarti(d) {
  if (d?.skor_kaynagi === "finbosoft") return `<div class="kart">
    <div class="ust-satir"><span class="baslik">Fiyat skoru</span><span class="soluk kucuk">0 ucuz · 100 pahalı</span></div>
    <div class="buyuk-puan">${fiyatSkoruRozeti(d)}</div>
    <p class="not">${kacis(d.skor_aciklamasi)} <a href="finbo.html">Finbosoft skorları</a></p>
    ${(d.skor_notlari || []).map((n) => `<p class="uyari">${kacis(n)}</p>`).join("")}</div>`;
  const b = d?.bilesenler || {};
  // skor_agirliklari kalitenin R² çarpanını zaten içerir (motorlar/degerleme.py); gösterilen ağırlık, puanı olan
  // bileşenlerin toplamına oranlanmış payıdır, toplamı 1 (site raporu, düzenleme sonrası, madde 24).
  const agToplam = Object.entries(d?.skor_agirliklari || {})
    .filter(([ad]) => b[ad]?.puan !== null && b[ad]?.puan !== undefined).reduce((t, [, v]) => t + v, 0);
  const satir = (ad) => {
    const x = b[ad];
    if (!x || x.puan === null || x.puan === undefined) return `<div class="kucuk soluk" title="${kacis(BILESEN_IPUCLARI[ad] || "")}">${kacis(BILESEN_ADLARI[ad])}: ${x?.not ? "katılmadı (güven düşük)" : "yok"}</div>`;
    const renk = x.puan < 40 ? "var(--al)" : x.puan >= 60 ? "var(--sat)" : "var(--tut)";
    const ag = d?.skor_agirliklari?.[ad];
    return `<div class="kucuk" title="${kacis(BILESEN_IPUCLARI[ad] || "")}">${kacis(BILESEN_ADLARI[ad])} <b>${sayi(x.puan, 0)}</b>
      ${ag != null && agToplam ? `<span class="soluk">· ağırlık ${sayi(ag / agToplam, 2)}</span>` : ""}
      <div class="bilesen-cubuk"><span style="width:${x.puan}%; background:${renk}"></span></div></div>`;
  };
  return `<div class="kart">
    <div class="ust-satir"><span class="baslik">Fiyat skoru</span><span class="soluk kucuk">0 ucuz · 100 aşırı pahalı</span></div>
    <div class="buyuk-puan">${fiyatSkoruRozeti(d)}</div>
    ${["tarihsel", "sektorel", "kalite", "gercek_deger", "analist"].map(satir).join("")}
    ${(d?.skor_notlari || []).map((n) => `<p class="uyari">${kacis(n)}</p>`).join("")}
    <p class="not">Beş bileşenin ağırlıklı ortalaması (bileşen adının üstüne gelince yöntemi görünür). Temel ağırlıklar
      0,25 / 0,25 / 0,20 / 0,15 / 0,15; kalitenin ağırlığı, özsermaye kârlılığı PD/DD'yi az açıklıyorsa (R² 0,3'ün altı)
      azaltılır${d?.eksik_bilesenler?.length ? ", eksik bileşenin ağırlığı diğerlerine dağıtılır" : ""}. Gösterilen ağırlıklar 100'e oranlanmıştır.</p>
  </div>`;
}

const KURUM_MEDYAN_AD = "kurum isabetine göre ağırlıklı medyan";
// Hedeffiyat'ın kendi özeti yalnız kurum kurum hedef yoksa ayrı kart olur; varsa kurum bölümünde tek satırdır (aynı konuda
// iki hedef sayısı yan yana durmasın).
function analistKarti(a, fiyat) {
  if (!a) return '<div class="kart"><div class="baslik">Hedeffiyat konsensüsü</div><p class="soluk kucuk">Veri yok.</p></div>';
  const fark = fiyat ? a.medyan / fiyat - 1 : null;
  return `<div class="kart">
    <div class="ust-satir"><span class="baslik">Hedeffiyat konsensüsü</span><span class="soluk kucuk">${a.analist_sayisi} analist · ${tarihMetni(a.tarih)}</span></div>
    <div class="buyuk-puan"><b style="font-size:22px">${sayi(a.medyan, 2)} TL</b><span class="soluk kucuk">sitenin medyan hedefi${fark !== null ? ` · ${yuzde(fark, 0)}` : ""}</span></div>
    <div class="kucuk">Aralık ${sayi(a.dusuk, 0)}–${sayi(a.yuksek, 0)} TL · ortalama ${sayi(a.ortalama, 2)}</div>
    <p class="not">Kaynak ${kacis(a.kaynak)}; sitenin kendi özeti, eski hedefler de içinde olabilir. Hiçbir puana girmez, yalnız
      karşılaştırma için.</p>
  </div>`;
}

function makroKarti(m) {
  if (!m) return '<div class="kart"><div class="baslik">Makro etki</div><p class="soluk kucuk">Hesaplanmadı.</p></div>';
  const a = m.ayrinti || {};
  const yon = m.makro_etki > 0.02 ? "lehine" : m.makro_etki < -0.02 ? "aleyhine" : "nötr";
  return `<div class="kart">
    <div class="ust-satir"><span class="baslik">Faiz duyarlılığı ve makro etki</span><span class="soluk kucuk">${tarihMetni(m.tarih)}</span></div>
    <div class="buyuk-puan"><b style="font-size:22px" class="${m.makro_etki > 0.02 ? "arti" : m.makro_etki < -0.02 ? "eksi" : "soluk"}">${m.makro_etki > 0 ? "+" : ""}${sayi(m.makro_etki, 2)}</b>
      <span class="soluk kucuk">bugünkü ortam bu hisse için ${yon} (−1 … +1)</span></div>
    <div class="kucuk">Faiz duyarlılığı <b>${sayi(m.duyarlilik, 2)}</b> (faiz düşüşünden ${m.duyarlilik > 0.5 ? "çok" : m.duyarlilik > 0.2 ? "orta" : "az"} yararlanır) · beta ${sayi(m.beta, 2)}</div>
    <div class="kucuk soluk">Sektör ön bilgisi ${sayi(a.sektor_on_bilgi, 1)} (${kacis(a.sektor || "–")}) ·
      bilanço ${a.bilanco_payi != null ? sayi(a.bilanco_payi, 2) : "–"}${a.net_borc_favok != null ? ` (net borç/FAVÖK ${sayi(a.net_borc_favok, 1)})` : ""} ·
      geçmiş tepki ${a.gecmis_tepki != null ? sayi(a.gecmis_tepki, 2) : "–"}${a.gecmis_egim_yuzde_puan_basina != null ? ` (2Y faiz 1 puan artınca haftalık ${yuzdeYaz(a.gecmis_egim_yuzde_puan_basina, 1)})` : ""}</div>
    <p class="not">Makro etki = 0,6 × Faiz Rüzgârı (${a.faiz_ruzgari != null ? sayi(a.faiz_ruzgari, 0) : "–"}) × duyarlılık + 0,25 × piyasa puanı × beta + 0,15 × sektör puanı.</p>
  </div>`;
}

const CARPAN_KISA = { fk: "F/K", pd_dd: "PD/DD", fd_favok: "FD/FAVÖK", fd_s: "FD/S" };
// Hesap ayrıntısındaki alanların okunur adı ve biçimi (yuzde: oran, tl: TL, kat: düz sayı). Listede olmayan alan yazılmaz.
const HESAP_ALANLARI = {
  ima: ["Çarpanların gösterdiği değer", "tl"], medyanlar: ["Ortanca çarpan", "kat"], kendi_carpanlari: ["Hissenin çarpanı", "kat"],
  sektor: ["Eş grubu", "metin"], es_sayisi: ["Eş sayısı", "adet"], gun_sayisi: ["Gün sayısı", "adet"], donem: ["Dönem", "metin"],
  serbest_nakit_ttm: ["Serbest nakit akımı (son 12 ay)", "mlr"], ilk_asama_buyume: ["İlk 5 yıl reel büyüme", "yuzde"],
  iskonto: ["İskonto", "yuzde"], son_buyume: ["Uzun vade reel büyüme", "yuzde"], son_deger_payi: ["Son değerin payı", "yuzde"],
  ozkaynak_payi: ["Firma değerinde özkaynağın payı", "yuzde"], hbk: ["Hisse başı kâr", "tl"], hbd: ["Hisse başı defter değeri", "tl"],
  carpan: ["Graham çarpanı", "kat"], kar_buyumesi: ["Reel net kâr büyümesi (yıllık)", "yuzde"], cekirdek_orani: ["Net kâr / çekirdek kâr", "kat"],
  roe: ["ROE (son 12 ay)", "yuzde"], normal_roe: ["ROE (8 çeyreğin ortancası)", "yuzde"], ozsermaye_maliyeti: ["Özsermaye maliyeti", "yuzde"],
  buyume: ["Beklenen nominal büyüme", "yuzde"], gerekceli_pddd: ["Gerekçeli PD/DD", "kat"], piyasa_pd_dd: ["Piyasadaki PD/DD", "kat"],
  nad: ["Net aktif değer", "mlr"], nad_hisse_basi: ["Hisse başı net aktif değer", "tl"], medyan_hedef: ["12 aylık hedef", "tl"],
  duzeltilmis_hedef: ["İyimserlik düşülmüş hedef", "tl"], iyimserlik: ["Ölçülmüş iyimserlik", "yuzde"],
  nominal_ozsermaye_maliyeti: ["12 aylık özsermaye maliyeti", "yuzde"], temettu: ["Son 12 ay temettü", "tl"],
  kurum_sayisi: ["Kurum sayısı", "adet"], en_dusuk: ["En düşük hedef", "tl"], en_yuksek: ["En yüksek hedef", "tl"],
};
function hesapMetni(m) {
  const yaz = (v, b) => v === null || v === undefined ? "–" : b === "yuzde" ? yuzdeYaz(v * 100, 1, false) : b === "mlr" ? `${sayi(v / 1e9, 2)} milyar TL`
    : b === "tl" ? `${sayi(v, 2)} TL` : b === "adet" ? sayi(v, 0) : b === "kat" ? sayi(v, 2) : String(v);
  const satirlar = Object.entries(HESAP_ALANLARI).filter(([k]) => m[k] !== null && m[k] !== undefined).map(([k, [ad, b]]) => {
    const v = m[k];
    return `${ad}: ${typeof v === "object" ? Object.entries(v).map(([a, y]) => `${CARPAN_KISA[a] || a} ${yaz(y, b)}`).join(" · ") : yaz(v, b)}`;
  });
  if (Array.isArray(m.kalemler)) satirlar.push(`İştirakler: ${m.kalemler.map((x) => `${x.kod} ${yuzdeYaz(x.oran, 1, false)} → ${sayi(x.deger / 1e9, 1)} milyar TL`).join("; ")}`);
  return satirlar.join("\n");
}

// Modelin not metni. NAD alt sınırsa "Gösterilmiyor …" cümlesi zaten yazıldığı için açıklamadaki eski "alt sınır" eki
// tekrar edilmez (site raporu, düzenleme sonrası, madde 23).
function modelNotu(m) {
  const metin = m.neden || m.aciklama || (m.sektor ? `Eşler: ${m.sektor} (${m.es_sayisi})` : "");
  return m.alt_sinir ? `Kapsam: ${metin.replace(/;\s*dolaylı paylar tanımlı değil, alt sınır\s*$/, "")}.`.replace(/\.\.$/, ".") : metin;
}

function modelTablosu(d) {
  const ag = d.birlesim?.agirliklar || {};
  const satirlar = Object.entries(d.modeller || {}).map(([ad, m]) => `<tr>
      <td><details class="model"><summary>${kacis(m.ad)}</summary><pre class="hesap">${kacis(hesapMetni(m))}</pre></details></td>
      <td class="sag">${m.deger && !m.alt_sinir ? sayi(m.deger, 2) : "–"}</td>
      <td class="sag soluk">${ag[ad] != null ? "%" + sayi(ag[ad] * 100, 0) : m.karsilastirma ? "karşılaştırma" : "–"}</td>
      <td class="kucuk soluk sarmal">${m.alt_sinir ? "Gösterilmiyor: dolaylı paylar (ayarlar.yaml → holding_dolayli_paylar) tanımlı değil; yalnız doğrudan iştiraklerle hesaplanan net aktif değer eksik kalır, gerçek değere katılmaz. "
        : ""}${m.karsilastirma ? "Gerçek değere katılmaz, karşılaştırma için: " : ""}${kacis(modelNotu(m))}${
        m.carpan_notu ? ` <span class="uyari-metin">${kacis(m.carpan_notu)}.</span>` : ""}${
        m.agirlik_notu ? ` <span class="uyari-metin">${kacis(m.agirlik_notu)}.</span>` : ""}${
        m.piyasanin_ima_ettigi_roe != null ? ` Piyasa fiyatı ${yuzdeYaz(m.piyasanin_ima_ettigi_roe * 100, 1, false)} ROE ima ediyor (son 12 ay ${yuzdeYaz(m.roe * 100, 1, false)}).` : ""}</td></tr>`).join("");
  const v = d.varsayimlar || {};
  return `<div class="tablo-kutu"><table class="olay-tablosu">
      <thead><tr><th>Model (hesap için tıkla)</th><th class="sag">Değer (TL)</th><th class="sag">Ağırlık</th><th>Not</th></tr></thead>
      <tbody>${satirlar}</tbody></table></div>
    <p class="not">Birleştirme: modeller logaritmik ölçekte, ölçülmüş hatalarıyla ters orantılı ağırlıkla birleşir; 1,5 kattan uzak bir modelin
      etkisi sınırlanır. Aralık, birleşimin ±${yuzdeYaz((d.birlesim?.hata_payi ?? 0.35) * 100, 0, false)} hata payıdır. XU100'ün 100 hissesinde sınanan hiçbir
      eş çarpanı yönteminin tipik hatası ${yuzdeYaz(38, 0, false)}'in altına inmedi; bu yüzden daha dar bir aralık yazılmaz.</p>
    <p class="not">Varsayımlar: bilanço ${kacis(v.bilanco_donemi || "–")}${v.tms29 === false ? " (TMS 29 uygulamıyor)" : ""} ·
      uzun vade reel faizi (reel risksiz) %${v.reel_risksiz != null ? sayi(v.reel_risksiz * 100, 1) : "–"} (10 yıllık tahvil %${sayi(v.TR10Y, 2)}, 24 ay enflasyon beklentisi %${sayi(v.TUFE_BEK_24AY, 1)}; Panel'deki fonlama ve Hesap'taki politika reel faizinden farklı) ·
      beta ${sayi(v.beta, 2)}${v.beta_varsayilan ? " (varsayılan)" : ""} · hisse risk primi %${sayi((v.hisse_risk_primi || 0) * 100, 1)} ·
      reel özsermaye maliyeti %${v.ozsermaye_maliyeti_reel != null ? sayi(v.ozsermaye_maliyeti_reel * 100, 1) : "–"}.
      Tutarlar bugünün TL'sinde. Varsayımlar ayarlar.yaml → degerleme.</p>`;
}

function bilesenTablosu(d) {
  const satirlar = [];
  for (const ad of ["tarihsel", "sektorel"]) {
    const b = d.bilesenler?.[ad];
    for (const [c, x] of Object.entries(b?.kalemler || {})) {
      satirlar.push(`<tr><td>${kacis(BILESEN_ADLARI[ad])}</td><td>${kacis({ fk: "F/K", pd_dd: "PD/DD", fd_favok: "FD/FAVÖK", fd_s: "FD/S" }[c] || c)}</td>
        <td class="sag">${x.deger != null ? sayi(x.deger, 2) : "–"}</td><td class="sag soluk">${x.medyan != null ? sayi(x.medyan, 2) : "–"}</td>
        <td class="sag">${sayi(x.yuzdelik, 0)}</td><td class="kucuk soluk">${kacis(x.not || "")}</td></tr>`);
    }
  }
  const s = d.bilesenler?.sektorel;
  return `<div class="tablo-kutu"><table class="sik">
      <thead><tr><th>Bileşen</th><th>Çarpan</th><th class="sag">Bugün</th><th class="sag">Medyan</th><th class="sag">Yüzdelik</th><th></th></tr></thead>
      <tbody>${satirlar.join("") || '<tr><td colspan="6" class="soluk">Yok</td></tr>'}</tbody></table></div>
    <p class="not">Tarihsel: hissenin TMS 29 sonrası günlük çarpan geçmişindeki sırası. Sektörel: ${kacis(s?.sektor || "–")} içindeki ${s?.es_sayisi ?? 0} hisseye göre sırası (FVT çarpanları, haftalık).
      Yüzdelik 100'e yaklaştıkça pahalı.</p>`;
}

function kaliteTablosu(k) {
  if (!k.length) return "";
  const ayrinti = (x) => {
    if (!x.ayrinti) return "";
    if (Array.isArray(x.ayrinti)) return x.ayrinti.map((m) => `${m.puan ? "✓" : "✗"} ${m.madde}`).join(" · ");
    return Object.entries(x.ayrinti).map(([a, v]) => `${a} ${typeof v === "number" ? sayi(v, 2) : v ?? "–"}`).join(" · ");
  };
  return `<div class="tablo-kutu"><table class="olay-tablosu">
      <thead><tr><th>Skor</th><th class="sag">Değer</th><th>Yorum</th><th>Bileşenler</th></tr></thead>
      <tbody>${k.map((x) => `<tr><td>${kacis(x.ad)} <span class="soluk kucuk">${kacis(x.donem)}</span></td>
        <td class="sag">${x.deger != null ? sayi(x.deger, 2) : "–"}</td><td>${kacis(x.yorum || "")}</td>
        <td class="kucuk soluk sarmal">${kacis(ayrinti(x))}</td></tr>`).join("")}</tbody></table></div>
    <p class="not">Piotroski F (0-9): 7+ güçlü, 3- zayıf. Altman Z'' (gelişmekte olan piyasalar): 5,85 üstü güvenli, 4,35 altı sıkıntı.
      Beneish M: −1,78 üstünde model, kârın muhasebeyle şişirilmiş olabileceğine işaret eder; tek başına kanıt değildir. Alacak satışın %1'inden azsa o kalem nötr sayılır. Beta: son 1 yıl, Blume düzeltmeli.</p>`;
}

async function degerYukle() {
  const kutu = document.getElementById("deger");
  let v;
  try {
    v = await getir(`/api/degerleme/${encodeURIComponent(kod)}`);
  } catch (e) {
    kutu.innerHTML = `<p class="eksi">Değerleme alınamadı: ${kacis(e.message)}</p>`;
    return;
  }
  const d = v.degerleme;
  if (!d) {
    kutu.innerHTML = '<p class="soluk">Değerleme henüz hesaplanmadı.</p>';
    return;
  }
  const katla = (baslik, icerik) => (icerik ? `<details class="deger-ayrinti"><summary>${baslik}</summary>${icerik}</details>` : "");
  kutu.innerHTML = `
    ${degerKarti(d, v.isabet)}
    <div class="kartlar">${skorKarti(d)}${v.kurum?.konsensus ? "" : analistKarti(d.analist, d.fiyat)}${makroKarti(v.makro)}</div>
    ${kurumKarti(v.kurum, d.fiyat, d.analist)}
    <h3>Kalite skorları</h3>${kaliteTablosu(v.kalite)}
    <h3>Ayrıntılar</h3>
    ${katla("Gerçek değer nasıl hesaplandı? Modeller, ağırlıklar ve varsayımlar", modelTablosu(d) + isabetAyariNotu(d) + varsayimSinamasi(d))}
    ${katla("Gerçek değer ne kadar isabetli? Geçmiş ölçümler", isabetKarti(v.isabet))}
    ${d.skor_kaynagi ? "" : katla("Fiyat skoru nasıl hesaplandı? Çarpanlar ve yüzdelikler", bilesenTablosu(d))}`;
}

// Ters DCF ve duyarlılık (motorlar/deger_ek.py): fiyatın hangi büyümeyi varsaydığı, varsayım değişirse nakit akımı modelinin sonucu
function varsayimSinamasi(d) {
  const ek = d.ek;
  if (!ek) return "";
  const y = (x, b = 1) => yuzdeSade(x, b);
  const t = ek.ters_dcf, dy = ek.duyarlilik;
  const parcalar = [];
  if (t?.ima_buyume !== null && t?.ima_buyume !== undefined) {
    parcalar.push(`<p><b>Fiyat neyi varsayıyor?</b> Bugünkü fiyat, önümüzdeki ${t.yil} yıl boyunca ${t.kaynak === "net_kar"
        ? "net kârın (serbest nakit akımı şu an negatif olduğu için kâr nakde dönecek varsayıldı)" : "serbest nakit akımının"} yılda
      <b>${y(t.ima_buyume)}</b> reel büyümesini varsayıyor${t.gecmis_buyume !== null && t.gecmis_buyume !== undefined
        ? ` (son 12 ayın reel satış büyümesi ${y(t.gecmis_buyume)})` : ""}. Varsayım geçmişten çok yüksekse fiyat iyimser,
      çok düşükse temkinli demektir.</p>`);
  }
  if (dy) {
    parcalar.push(`<p class="kucuk soluk">Nakit akımı modeli, varsayımlar değişirse (hisse başı, TL):</p>
      <div class="tablo-kutu"><table class="sik"><thead><tr><th>İskonto ↓ · uzun vade büyüme →</th>${dy.son_buyume.map((g) => `<th class="sag">${y(g)}</th>`).join("")}</tr></thead>
      <tbody>${dy.iskonto.map((r, i) => `<tr><td>${y(r)}</td>${dy.deger[i].map((v, j) => `<td class="sag${i === 1 && j === 1 ? " vurgulu" : ""}">${tl(v)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`);
  }
  return parcalar.length ? `<div class="kart">${parcalar.join("")}</div>` : "";
}

function isabetAyariNotu(d) {
  const liste = Object.values(d.modeller || {}).filter((m) => m?.isabet_ayari);
  if (!liste.length) return "";
  return `<p class="not">Ağırlıklar geçmiş isabete göre ayarlandı: ${liste.map((a) => `"${kacis(a.ad)}" ${a.isabet_ayari.n} ölçümde XU100'e göre
    doğru yön %${sayi(a.isabet_ayari.isabet * 100, 0)}, ağırlık çarpanı ${sayi(a.isabet_ayari.carpan, 2)}`).join("; ")}.
    Diğer modellerin isabeti ölçüldükçe aynı kural uygulanır.</p>`;
}

// Kurumların hedefleri (motorlar/kurum_karnesi.py): her kurumun son 6 aydaki en son hedefi, revizyonlar, isabet
const yz2 = (x) => (x === null || x === undefined ? "–" : `${x > 0 ? "+" : x < 0 ? "−" : ""}%${sayi(Math.abs(x) * 100, 1)}`);
function kurumKarti(k, fiyat, analist) {
  const s = k?.konsensus;
  if (!s) return "";
  const y = yuzdeSade;
  const pot = (h) => (fiyat ? `<span class="${yonSinifi(h / fiyat - 1)}">${yuzde(h / fiyat - 1, 0)}</span>` : "–");
  const g12 = k.genel?.["12ay"];
  const karne = (r) => {
    const x = r.karne?.["12ay"] || r.karne?.["6ay"];
    return x ? `${y(x.ulasti)} <span class="soluk kucuk">(${x.n})</span>` : '<span class="soluk">–</span>';
  };
  const tav = Object.entries(s.tavsiye || {}).filter(([t]) => t && t !== "null").map(([t, n]) => `${n} ${kacis(t)}`).join(" · ");
  const hedefler = (s.kurumlar || []).map((r) => r.hedef).filter((x) => x > 0).sort((a, b) => a - b);
  const duzMedyan = hedefler.length ? (hedefler.length % 2 ? hedefler[(hedefler.length - 1) / 2]
    : (hedefler[hedefler.length / 2 - 1] + hedefler[hedefler.length / 2]) / 2) : null;
  return `<h3>Kurumların hedefleri</h3>
    <div class="kart">
      <p><b>${s.kurum_sayisi}</b> kurumun son 6 aydaki hedefi: ${KURUM_MEDYAN_AD} <b>${sayi(s.agirlikli_medyan, 2)} TL</b> (${pot(s.agirlikli_medyan)})${
        duzMedyan !== null ? `; listedeki hedeflerin düz medyanı ${sayi(duzMedyan, 2)} TL` : ""},
        en düşük ${sayi(s.en_dusuk, 2)} – en yüksek ${sayi(s.en_yuksek, 2)} TL. ${tav ? `Tavsiyeler: ${tav}.` : ""}
        Son 30 günde <b class="arti">${s.yukselten_30}</b> kurum hedefini yükseltti, <b class="eksi">${s.dusuren_30}</b> kurum düşürdü.</p>
      ${g12 ? `<p class="kucuk">Kurum hedefleri geçmişte ne kadar tuttu? 12 aylık ${g12.n} hedefte dönem içinde ulaşılma oranı ${y(g12.ulasti)},
        dönem sonunda ulaşılma oranı ${y(g12.sonda)}. Hedeflerin ima ettiği getiri ortalama ${y(g12.ima)}, gerçekleşen ${y(g12.gerceklesen)};
        aradaki iyimserlik (${y(k.iyimserlik)}) değerlemede hedeften düşülüyor.</p>` : ""}
      ${k.revizyon?.yukseltme?.car20?.n ? `<p class="kucuk">Hedef revizyonlarından sonra (bütün hisseler): yükseltmeden sonraki 20 günde hisse
        XU100'e göre ortalama ${yz2(k.revizyon.yukseltme.car20.ort)} (${k.revizyon.yukseltme.car20.n} revizyon), düşürmeden sonra
        ${yz2(k.revizyon.dusurme?.car20?.ort)} (${k.revizyon.dusurme?.car20?.n || 0} revizyon).</p>` : ""}
      <div class="tablo-kutu"><table class="sik"><thead><tr><th>Kurum</th><th>Tarih</th><th class="sag">Hedef</th><th class="sag">Önceki</th>
        <th>Tavsiye</th><th class="sag">Potansiyel</th>
        <th class="sag" title="Bu kurumun geçmiş 12 aylık (yoksa 6 aylık) hedeflerine dönem içinde ulaşılma oranı; parantezde ölçüm sayısı">Kurumun isabeti</th></tr></thead>
        <tbody>${s.kurumlar.map((r) => `<tr><td>${kacis(r.kurum)}${r.yabanci ? ' <span class="rozet yabanci" title="Yabancı kurum: haber gününde etkisi yerli kurumların yaklaşık iki katı (araştırma, 2023–2026)">yabancı</span>' : ""}</td><td class="soluk">${zamanMetni(r.tarih)}</td>
          <td class="sag"><b>${sayi(r.hedef, 2)}</b></td>
          <td class="sag ${r.onceki_hedef ? (r.hedef > r.onceki_hedef ? "arti" : "eksi") : "soluk"}">${r.onceki_hedef ? sayi(r.onceki_hedef, 2) : "–"}</td>
          <td>${r.tavsiye ? `<span class="rozet ${r.tavsiye === "AL" ? "al" : r.tavsiye === "SAT" ? "sat" : "tut"}">${kacis(r.tavsiye)}</span>` : "–"}</td>
          <td class="sag">${pot(r.hedef)}</td><td class="sag">${karne(r)}</td></tr>`).join("")}</tbody></table></div>
      ${analist?.medyan ? `<p class="kucuk soluk">Sitenin kendi özeti (hedeffiyat konsensüsü): medyan ${sayi(analist.medyan, 2)} TL, ${analist.analist_sayisi} analist,
        ${tarihMetni(analist.tarih)}. Eski hedefler de içinde olabilir; hiçbir puana girmez.</p>` : ""}
      <p class="not">Kaynak: hedeffiyat.com.tr. Kedi Gözü'nün kullandığı sayı ${KURUM_MEDYAN_AD}dır: geçmişte hedefi daha çok tutan kurum
        daha ağır sayılır (az ölçümü olan kurum ortalamaya çekilir); bu yüzden düz medyandan ve sitenin konsensüsünden farklı olabilir.
        Analist görüşü yalnız fiyat skorunun "analist" bileşenine girer; gerçek değere katılmaz, yalnız güvenini denetler.</p>
    </div>`;
}

// Gerçek değer ne kadar isabetli? (motorlar/deger_isabet.py) Söylenen değere fiyat 3, 6, 12 ay sonra gitti mi.
const UFUK_ADLARI = { "3ay": "3 ay", "6ay": "6 ay", "12ay": "12 ay" };
function isabetKarti(i) {
  if (!i) return "";
  const y = (x) => yuzdeSade(x);
  const satir = (t) => `<tr><td>${kacis(t.ad)}</td><td>${UFUK_ADLARI[t.ufuk] || t.ufuk}</td><td class="sag">${t.n}</td>
      <td class="sag"><b>${y(t.goreli_isabet)}</b></td><td class="sag">${y(t.hedefe_ulasti)}</td><td class="sag">${y(t.sonda_ulasti)}</td>
      <td class="sag">${y(t.medyan_hata)}</td></tr>`;
  const tablo = (liste) => (liste.length ? `<div class="tablo-kutu"><table class="sik"><thead><tr><th>Değer</th><th>Ufuk</th>
      <th class="sag">Ölçüm</th><th class="sag" title="Ucuz denen XU100'den iyi, pahalı denen kötü gitti mi">Doğru yön (XU100'e göre)</th>
      <th class="sag" title="Dönem içinde herhangi bir kapanış değere ulaştı mı">Değere ulaştı</th>
      <th class="sag" title="Dönem sonunda fiyat değerin ötesinde mi">Dönem sonunda</th>
      <th class="sag" title="Dönem sonu fiyatının değere uzaklığı (ortanca)">Sapma</th></tr></thead>
      <tbody>${liste.map(satir).join("")}</tbody></table></div>` : "");
  const gd = i.genel.tablo.filter((t) => t.kaynak !== "gecmis_model" && !t.kaynak.startsWith("model:"));
  const b = i.genel.bekleyen;
  const bekleme = i.genel.tablo.some((t) => t.kaynak === "gercek_deger") ? "" : `<p>${b
      ? `Şimdiki yöntemin gerçek değerleri ${zamanMetni(b.ilk_kayit)} tarihinden beri her gün kaydediliyor. İlk 3 aylık sonuç
      <b>${zamanMetni(b.ilk_sonuc_3ay)}</b>, ilk 12 aylık sonuç ${zamanMetni(b.ilk_sonuc_12ay)} tarihinde görünecek.`
      : "Şimdiki yöntemin kaydı henüz başlamadı."} O zamana kadar aşağıda, bugünden geriye doğru ölçülebilen tek model var.</p>`;
  const gm = i.genel.tablo.filter((t) => t.kaynak === "gecmis_model");
  const hm = i.hisse.tablo.filter((t) => t.kaynak === "gecmis_model" && t.ufuk === "3ay")[0];
  const k = i.genel.kiyas;
  return `<div class="kart">
      ${bekleme}
      ${tablo(gd)}
      ${gm.length ? `<p style="margin-top:12px"><b>Kendi geçmiş çarpanına göre değer</b> (bütün hisseler, geriye dönük yeniden hesap):</p>${tablo(gm)}` : ""}
      ${hm ? `<p>Bu hissede 3 ay sonra doğru yön: <b>${y(hm.goreli_isabet)}</b> (${hm.n} ölçüm).</p>` : ""}
      <p class="soluk kucuk">Kıyas: analistlerin 12 aylık hedeflerinin ${y(k.sonda_ulasti)}'i dönem sonunda, ${y(k.hedefe_ulasti)}'ü dönem içinde
        tutuyor; ortalama sapma ${y(k.ortalama_hata)} (${kacis(k.kaynak)}). Doğru yön %50 civarındaysa değer, fiyatın nereye gideceğini
        yazı-turadan iyi tahmin etmiyor demektir.</p>
    </div>`;
}
