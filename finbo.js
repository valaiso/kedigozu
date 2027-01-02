// Finbosoft fiyat skoru: kullanıcının başlattığı okuma (isler/finbo_oku.py), okunan skorlar, aradaki günlerin tahmini ve tahminin isabeti (motorlar/finbo_skor.py).

const FINBO_GRUP = { once: "Önce bunlar", takip: "Takipteki diğer hisseler", ek: "Ek hisseler (yalnız tahmini öğretmek için)" };
const FINBO_TUR = { girilen: "bugünün skoru", tahmin: "tahmin", son: "son okunan" };
const FINBO_HUKUM = {
  BEKLIYOR: ["Tahmin için skor bekleniyor", "En az 30 hissenin skoru gelince tahmin denenir. O zamana kadar okunan skorlar aynen kullanılır."],
  OGRENILDI: ["Tahmin çalışıyor", "Skor okumadığın günleri tahmin dolduruyor. Yeni skor geldikçe kendini düzeltir."],
  KISMEN: ["Tahmin kabaca çalışıyor", "Yönü gösterir, tek tek rakamlara güvenme. Yeni skor geldikçe kendini düzeltir."],
  OGRENILEMEDI: ["Tahmin henüz güvenilir değil", "Bu yüzden tahmin gösterilmiyor; skor okumadığın günde son okunan skor kalıyor."],
};
const fb = (ad) => document.getElementById(`finbo-${ad}`);
const finboSayi = (x) => (x === null || x === undefined ? "–" : sayi(x, Number.isInteger(x) ? 0 : 1));
let finboVeri = null;

function finboSonucCiz() {
  const o = finboVeri.ogrenme, [baslik, aciklama] = FINBO_HUKUM[o.hukum], olcu = [];
  if (o.hata !== null) {
    olcu.push(["Skorunu hiç görmediği hissede hata", `${sayi(o.hata, 1)} puan`]);
    olcu.push(["Herkese ortalamayı yazsak hata", `${sayi(o.taban, 1)} puan`]);
    if (o.uyum !== null) olcu.push(["Ucuzdan pahalıya sıralama uyumu", `${sayi(o.uyum, 2)} / 1`]);
  }
  const ileri = o.ileri.length ? `<h3>Her okumada ne kadar yanılmış?</h3><div class="tablo-kutu"><table class="sik"><thead><tr><th>Okuma günü</th><th class="sag">Hisse</th>
      <th class="sag">Tahminin hatası</th><th class="sag">Son skoru aynen bıraksak</th></tr></thead><tbody>${o.ileri.map((i) => `<tr><td>${tarihMetni(i.tarih)}</td>
      <td class="sag">${i.adet}</td><td class="sag"><b>${sayi(i.model, 1)}</b></td><td class="sag">${sayi(i.sabit, 1)}</td></tr>`).join("")}</tbody></table></div>` : "";
  const sapan = o.sapan.length ? `<p class="not">En çok yanıldığı hisseler: ${o.sapan.map((s) => `${kacis(s.kod)} (Finbosoft ${finboSayi(s.skor)}, tahmin ${sayi(s.model, 0)})`).join(", ")}.</p>` : "";
  const etki = o.agirlik.length ? `<p class="not">Skoru en çok etkileyen ölçüler: ${o.agirlik.slice(0, 3).map((a) => `${kacis(a.ad)} (${a.etki >= 0 ? "yükseltiyor" : "düşürüyor"})`).join(", ")}.</p>` : "";
  fb("sonuc").innerHTML = `<div class="kart"><p class="finbo-hukum">${baslik}</p><p class="soluk" style="margin:0">${aciklama}</p>
    ${olcu.length ? `<div class="finbo-olcu">${olcu.map(([a, d]) => `<div><span>${a}</span><b>${d}</b></div>`).join("")}</div>` : ""}${etki}${sapan}${ileri}
    <p class="not">Skor bir hissenin ucuz mu pahalı mı olduğunu anlatır, kazandıracağını göstermez. Alım satım kararına girmez.</p></div>`;
}

function finboListeCiz() {
  const satir = (h) => {
    const s = h.skor, g = h.girilen;
    return `<tr><td><b>${kacis(h.kod)}</b> <span class="soluk kucuk dar-gizle">${kacis(h.ad)}</span></td>
      <td class="sag">${s ? `${fiyatSkoruRozeti({ fiyat_skoru: s.skor })}` : "–"}</td><td><span class="soluk kucuk">${s ? FINBO_TUR[s.tur] : ""}</span></td>
      <td class="sag">${g ? `${finboSayi(g.skor)} <span class="soluk kucuk">${tarihMetni(g.tarih)}</span>` : "–"}</td></tr>`;
  };
  fb("liste").innerHTML = `<div class="tablo-kutu"><table class="sik"><thead><tr><th>Hisse</th><th class="sag">Skor</th><th></th>
      <th class="sag">Son skor</th></tr></thead><tbody>${Object.entries(FINBO_GRUP).map(([g, ad]) => {
    const l = finboVeri.hisseler.filter((h) => h.grup === g);
    return `<tr class="grup"><td colspan="4">${ad}: ${l.filter((h) => h.girilen).length} / ${l.length} skor var</td></tr>${l.map(satir).join("")}`;
  }).join("")}</tbody></table></div><p class="not">0 ucuz, 100 pahalı. Tahminde kullanılan çarpan verisi: ${finboVeri.veri_tarihi ? tarihMetni(finboVeri.veri_tarihi) : "yok"}.</p>`;
}

async function finboYukle() {
  try {
    finboVeri = await getir("/api/finbo");
  } catch (e) {
    fb("liste").innerHTML = `<p class="soluk">${window.kediYayin ? "Skorlar bu kopyada yok. Bilgisayardaki siteden bakabilirsin."
      : "Veri okunamadı. Sayfayı yenile; sürerse uygulamayı yeniden başlat."}</p>`;
    return;
  }
  fb("ilerleme").textContent = `${finboVeri.hisseler.filter((h) => h.girilen).length} / ${finboVeri.hisseler.length} hissede skor var`;
  finboOkumaCiz();
  finboSonucCiz();
  finboListeCiz();
}

// Okumayı yalnız kullanıcı başlatır; sürerken sayfa birkaç saniyede bir ilerlemeyi yoklar, bitince kendini yeniler.
let finboBekleyen = null, finboYoklama = null;      // düğmeye basılınca {onceki, an}: iş daha kayda geçmemiş olabilir
const finboOkunuyor = () => finboVeri.okuma?.durum === "calisiyor" || !!finboBekleyen;

function finboOkumaCiz() {
  const v = finboVeri, o = v.okuma, hata = o?.durum === "hata" ? (o.mesaj || "").replace(/^\w+(Error|Hatasi): /, "") : "";
  const suruyor = finboOkunuyor(), tamam = v.okunan >= v.toplam;
  const giris = v.izin && !suruyor && (!v.giris_yapildi || (o?.durum === "hata" && /OturumHatasi|hiç giriş/.test(o.mesaj || "")));
  const gun = v.son_tarih ? Math.round((new Date(v.bugun) - new Date(v.son_tarih)) / 864e5) : null;
  fb("okuma-baslik").textContent = !v.izin ? "Finbosoft okuması kapalı" : suruyor ? `Skorlar okunuyor… ${v.okunan} / ${v.toplam}`
    : giris ? "Finbosoft'a giriş yapman gerekiyor" : hata ? "Son okuma tamamlanamadı" : tamam ? "Bugünün skorları tamam"
    : gun === null ? "Skorlar hiç okunmadı" : gun >= 7 ? "1 haftadır okumadık" : `Son okuma: ${tarihMetni(v.son_tarih)}`;
  fb("okuma").textContent = !v.izin ? "Finbosoft'a bağlanılmıyor; son skorlar ve tahmin kullanılıyor."
    : suruyor ? "Birkaç dakika sürer, sayfa kendini yeniler. Bu sırada siteyi kullanabilirsin."
    : giris ? "Düğmeye bas, açılan pencerede giriş yap, sonra \"Skorları oku\"ya bas."
    : hata ? `${hata}. Kalan ${v.toplam - v.okunan} hisse için yeniden basabilirsin.`
    : tamam ? `${v.toplam} hisse okundu. Her hisse günde bir kez okunabiliyor; yarından itibaren istediğin zaman yeniden okuyabilirsin.`
    : "İstediğin gün, istediğin saatte oku. 1 hafta geçerse akşam özetinde bir kez hatırlatılır.";
  fb("oturum").hidden = !giris;
  fb("oturum").classList.toggle("birincil", giris);
  fb("oku").hidden = !v.izin || (tamam && !suruyor);
  fb("oku").classList.toggle("birincil", !giris);
  fb("oku").disabled = suruyor;
  clearTimeout(finboYoklama);
  if (suruyor && !window.kediYayin) finboYoklama = setTimeout(finboYokla, 4000);
}

async function finboYokla() {
  try {
    const d = await getir("/api/finbo/durum");
    if (finboBekleyen && (d.okuma?.id !== finboBekleyen.onceki || Date.now() - finboBekleyen.an > 60000)) finboBekleyen = null;
    Object.assign(finboVeri, d);
    if (!finboOkunuyor()) { fb("okuma-mesaj").textContent = ""; await finboYukle(); return; }
  } catch (e) { /* sunucu yeniden başlıyor olabilir; sonraki yoklamada denenir */ }
  finboOkumaCiz();
}

const finboGonder = (adres, govde) => fetch(adres, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(govde) })
  .then(async (y) => { const v = await y.json(); if (!y.ok) throw new Error(typeof v.detail === "string" ? v.detail : "Kaydedilemedi"); return v; });

fb("oturum").addEventListener("click", async () => {
  try {
    await finboGonder("/api/finbo/giris", {});
    fb("okuma-mesaj").textContent = "Bu bilgisayarda bir Edge penceresi açıldı. Orada giriş yap, sonra buraya dönüp \"Skorları oku\"ya bas.";
  } catch (e) { fb("okuma-mesaj").textContent = e.message; }
});
fb("oku").addEventListener("click", async () => {
  fb("oku").disabled = true;
  try {
    const c = await finboGonder("/api/finbo/oku", {});
    finboBekleyen = { onceki: c.onceki, an: Date.now() };
    fb("okuma-mesaj").textContent = "";
    finboOkumaCiz();
  } catch (e) { await finboYukle(); fb("okuma-mesaj").textContent = e.message; }
});
finboYukle();
