// yonetici.js — Yönetici paneli
// Sadece okuma yapar, veritabanında hiçbir şeyi değiştirmez. Veriler:
//   v_depo_stok        -> stok sağlığı, depo karşılaştırması
//   v_kritik_urunler   -> sipariş önerileri
//   v_hareket_gecmisi  -> giriş/çıkış toplamları, en hareketli ürünler
//   v_tedarikci_ozet   -> tedarikçi yetkilisi, iletişim ve risk tablosu (GROUP BY'lı View)
// Önerilen sipariş miktarı: stoğu kritik seviyenin iki katına çıkaracak kadar (2 × kritik seviye − mevcut stok).
// Sayfa sadece yönetici hesabıyla giriş yapınca açılır (rol v_ben'den gelir). Giriş yoksa ya da görevliyse
// "yöneticiye özel" uyarısı görünür; menüde de bu sayfa sadece yöneticiye görünür.

const ONERI_KATSAYISI = 2;
let siparisSatirlari = [];   // Excel'e indirme için

iskeletiKur();
document.getElementById('hero-ikon').innerHTML = ikon('panel');
document.getElementById('bugun').textContent = new Date().toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', weekday: 'long' });
document.getElementById('indir').innerHTML = ikon('indir') + '<span>Excel\'e indir</span>';
yenileDugmesi(yukle);
ilkGorunum();
yukle();
document.addEventListener('veri-degisti', yukle);

document.getElementById('indir').addEventListener('click', function () {
  csvIndir('siparis-onerileri.csv', ['Tedarikçi', 'Yetkili', 'Telefon', 'E-posta', 'Ürün', 'Depo', 'Mevcut stok', 'Kritik seviye', 'Önerilen sipariş'], siparisSatirlari);
});

function ilkGorunum() {
  document.getElementById('olcumler').innerHTML = [1, 2, 3, 4].map(() => '<div class="olcum">' + yukleniyorHtml(2) + '</div>').join('');
  ['siparis', 'depolar', 'hareketli', 'tedarikci-tablo'].forEach(id => { document.getElementById(id).innerHTML = yukleniyorHtml(5); });
}

function oneriMiktari(k) {
  return Math.max(ONERI_KATSAYISI * k.kritik_stok - k.miktar, k.eksik_miktar);
}

async function yukle() {
  tedarikciSozu = null;   // Yenile'ye basınca tedarikçiler de yeniden çekilsin
  await oturumuGetir();
  const ana = document.querySelector('main.icerik');
  if (!(OTURUM.ben && OTURUM.ben.rol === 'yonetici')) {
    const girisYok = !OTURUM.kullanici;
    ana.innerHTML =
      '<header class="sayfa-bas"><div><h1>Yönetici paneli</h1>' +
        '<p>Sipariş önerileri, depo karşılaştırması ve tedarikçi riskleri.</p></div></header>' +
      kilitliHtml('Bu sayfa yöneticiye özel',
        girisYok ? 'Bu bilgileri görmek için yönetici hesabıyla giriş yap.'
        : gorevliMi() ? 'Depo görevlisi olarak giriş yaptın. Bu sayfa sadece yönetici hesabında görünür.'
        : 'Bu hesabın rolü bulunamadı. Yöneticinin kullanıcılar tablosunda rolünü tanımlaması gerekiyor.',
        (girisYok ? '<button class="dugme birincil" type="button" id="yonetici-giris">' + ikon('kilit') + '<span>Giriş yap</span></button>' : '') +
        '<a class="dugme" href="index.html">Genel bakışa dön</a>');
    const giris = document.getElementById('yonetici-giris');
    if (giris) giris.addEventListener('click', function () { girisIste('Yönetici paneli için yönetici hesabıyla giriş yap.'); });
    tedarikcileriGetir();   // küçük bir okuma: yan menüdeki bağlantı durumu güncellensin
    return;
  }
  if (ana.querySelector('.yalniz-yonetici')) { location.reload(); return; }   // yönetici giriş yaptı, sayfa baştan kurulsun
  try {
    const sonuc = await Promise.all([
      getir(db.from('v_depo_stok').select('*').order('depo_adi').order('urun_adi')),
      getir(db.from('v_kritik_urunler').select('*').order('eksik_miktar', { ascending: false })),
      getir(db.from('v_hareket_gecmisi').select('*').order('olusturulma_tarihi', { ascending: false })),
      tedarikcileriGetir(),
      katalogGetir(),   // ürün adlarının yanına marka
    ]);
    const stok = sonuc[0], kritik = sonuc[1], hareket = sonuc[2], firmalar = sonuc[3] || [];

    heroyuCiz(stok, kritik);
    olcumleriCiz(stok, kritik, hareket, firmalar);
    siparisleriCiz(kritik);
    depolariCiz(stok, hareket);
    hareketlileriCiz(hareket);
    tedarikciTablosunuCiz(firmalar, stok);
    guncellemeYaz();
  } catch (hata) {
    ['siparis', 'depolar', 'hareketli', 'tedarikci-tablo'].forEach(id => hataGoster(document.getElementById(id), hata, yukle));
    document.getElementById('olcumler').innerHTML = '';
    document.getElementById('hero-baslik').textContent = 'Veriler yüklenemedi';
  }
}

// ---------- Durum özeti ----------
function heroyuCiz(stok, kritik) {
  const yeterli = stok.filter(s => s.durum === 'Yeterli').length;
  const oran = stok.length ? yeterli / stok.length : 1;
  const firmaSayisi = new Set(kritik.map(k => k.tedarikci)).size;
  const toplamOneri = kritik.reduce((t, k) => t + oneriMiktari(k), 0);
  const acil = kritik.find(k => k.miktar === 0) || kritik[0];

  document.getElementById('hero-baslik').textContent = kritik.length
    ? kritik.length + ' ürün için sipariş zamanı'
    : 'Bütün stoklar yeterli';

  document.getElementById('hero-yazi').textContent = kritik.length
    ? firmaSayisi + ' tedarikçiden toplam ' + sayi(toplamOneri) + ' adet sipariş öneriliyor. En acil: ' +
      acil.urun_adi + ', ' + acil.depo_adi + (acil.miktar === 0 ? ' (tükendi).' : ' (' + acil.eksik_miktar + ' adet eksik).')
    : 'Kritik seviyenin altına düşen ürün yok, şu an sipariş gerekmiyor.';

  // Stok sağlığı halkası: yeterli stok kaydı / bütün stok kayıtları
  const r = 52, cevre = 2 * Math.PI * r;
  document.getElementById('halka').innerHTML =
    '<svg viewBox="0 0 120 120" aria-hidden="true">' +
      '<circle cx="60" cy="60" r="' + r + '" class="halka-iz"/>' +
      '<circle cx="60" cy="60" r="' + r + '" class="halka-dolu" style="stroke-dasharray:' + (cevre * oran).toFixed(1) + ' ' + cevre.toFixed(1) + '"/>' +
    '</svg>' +
    '<div class="halka-yazi"><strong>' + kacir(new Intl.NumberFormat('tr-TR', { style: 'percent' }).format(oran)) + '</strong>' +
    '<span>Stok sağlığı</span><small>' + yeterli + ' / ' + stok.length + ' kayıt yeterli</small></div>';
}

// ---------- Özet şeridi ----------
function olcumleriCiz(stok, kritik, hareket, firmalar) {
  const depolar = [...new Set(stok.map(s => s.depo_adi))];
  const toplam = stok.reduce((t, s) => t + s.miktar, 0);
  const girisAdet = hareket.filter(h => girisMi(h.hareket_tipi)).reduce((t, h) => t + h.miktar, 0);
  const cikisAdet = hareket.filter(h => !girisMi(h.hareket_tipi)).reduce((t, h) => t + h.miktar, 0);
  const net = girisAdet - cikisAdet;
  const riskli = firmalar.filter(f => f.kritik_stok_sayisi > 0).length;
  const oneri = kritik.reduce((t, k) => t + oneriMiktari(k), 0);

  const kart = (ikonHtml, ad, deger, alt) =>
    '<div class="olcum"><span class="ad">' + ikonHtml + kacir(ad) + '</span>' + deger + '<div class="alt">' + kacir(alt) + '</div></div>';

  document.getElementById('olcumler').innerHTML =
    kart(ikon('stok'), 'Toplam stok', '<span class="deger">' + sayi(toplam) + ' <small>adet</small></span>',
      depolar.map(d => d + ': ' + sayi(stok.filter(s => s.depo_adi === d).reduce((t, s) => t + s.miktar, 0))).join(', ')) +
    kart(ikon('uyari', 'kritik'), 'Sipariş önerisi', '<span class="deger">' + sayi(oneri) + ' <small>adet</small></span>',
      kritik.length + ' kalem, ' + new Set(kritik.map(k => k.tedarikci)).size + ' tedarikçi') +
    kart(ikon('hareket'), 'Net stok değişimi', '<span class="deger">' + (net > 0 ? '+' : net < 0 ? '−' : '') + sayi(Math.abs(net)) + ' <small>adet</small></span>',
      '+' + sayi(girisAdet) + ' giriş, −' + sayi(cikisAdet) + ' çıkış') +
    kart(ikon('firma'), 'Riskli tedarikçi', '<span class="deger">' + riskli + ' <small>/ ' + firmalar.length + '</small></span>',
      riskli ? 'Ürünlerinden biri kritik seviyede' : 'Hiçbir firmada kritik stok yok');
}

// ---------- Sipariş önerileri ----------
let siparisOnerileri = [];   // "Sipariş aç" düğmelerinin açacağı formlar
document.getElementById('siparis').addEventListener('click', function (e) {
  const b = e.target.closest('[data-oneri]');
  if (b) siparisFormunuAc(siparisOnerileri[Number(b.dataset.oneri)]);
});

function siparisleriCiz(kritik) {
  const yer = document.getElementById('siparis');
  siparisSatirlari = [];
  siparisOnerileri = [];

  if (kritik.length === 0) {
    yer.innerHTML = bosHtml('Sipariş gerekmiyor', 'Bütün ürünlerin stoğu kritik seviyenin üstünde.');
    return;
  }

  // Tedarikçiye göre grupla; tükenen ürünü olan ve eksiği çok olan firma önce
  const gruplar = {};
  kritik.forEach(k => { (gruplar[k.tedarikci] = gruplar[k.tedarikci] || []).push(k); });
  const sirali = Object.keys(gruplar).sort(function (a, b) {
    const ta = gruplar[a].some(k => k.miktar === 0), tb = gruplar[b].some(k => k.miktar === 0);
    if (ta !== tb) return ta ? -1 : 1;
    const ea = gruplar[a].reduce((t, k) => t + k.eksik_miktar, 0), eb = gruplar[b].reduce((t, k) => t + k.eksik_miktar, 0);
    return eb - ea || a.localeCompare(b, 'tr');
  });

  yer.innerHTML = '<div class="siparis-liste">' + sirali.map(function (ad) {
    const urunler = gruplar[ad].slice().sort((x, y) => x.miktar - y.miktar || y.eksik_miktar - x.eksik_miktar);
    const f = TEDARIKCI[ad] || {};
    const toplam = urunler.reduce((t, k) => t + oneriMiktari(k), 0);

    urunler.forEach(k => siparisSatirlari.push([ad, f.yetkili_adi || '', telefonYaz(f.telefon), f.eposta || '', k.urun_adi, k.depo_adi, k.miktar, k.kritik_stok, oneriMiktari(k)]));

    // Sipariş e-postası taslağı (e-posta uygulamasında açılır, kendiliğinden gönderilmez)
    const govde = 'Merhaba' + (f.yetkili_adi ? ' ' + f.yetkili_adi : '') + ',\n\nAşağıdaki ürünler için sipariş vermek istiyoruz:\n' +
      urunler.map(k => '- ' + k.urun_adi + ' (' + k.depo_adi + '): ' + oneriMiktari(k) + ' adet').join('\n') +
      '\n\nToplam: ' + toplam + ' adet\n\nTeşekkürler,\nAkıllı Depo';
    const eposta = f.eposta
      ? '<a class="dugme kucuk" href="' + kacir('mailto:' + f.eposta + '?subject=' + encodeURIComponent('Sipariş talebi') + '&body=' + encodeURIComponent(govde)) + '">' +
        ikon('eposta') + '<span>Sipariş e-postası hazırla</span></a>'
      : '';

    const kisi = [f.yetkili_adi ? kacir(f.yetkili_adi) : '', f.telefon ? telefonLinki(f.telefon) : ''].filter(Boolean).join(', ');

    // SCRUM-44: öneriden sipariş aç (bir sipariş tek depoya gider; iki depo varsa iki düğme)
    const depolar = [...new Set(urunler.map(k => k.depo_adi))];
    const siparisDugmeleri = depolar.map(function (dp) {
      siparisOnerileri.push({ tedarikciAdi: ad, depoAdi: dp, kalemler: urunler.filter(k => k.depo_adi === dp).map(k => ({ urunAdi: k.urun_adi, miktar: oneriMiktari(k) })) });
      return '<button type="button" class="dugme kucuk birincil" data-oneri="' + (siparisOnerileri.length - 1) + '">' + ikon('siparis') +
        '<span>Sipariş aç' + (depolar.length > 1 ? ': ' + kacir(dp) : '') + '</span></button>';
    }).join('');

    const satirlar = urunler.map(k =>
      '<tr>' +
        '<td data-l="Ürün"><span class="urun-depo"><button type="button" class="urun-link" data-urun="' + kacir(k.urun_adi) + '">' + kacir(markaliAd(k.urun_adi)) + '</button>' +
          '<span class="alt-satir">' + kacir(k.depo_adi) + '</span></span></td>' +
        '<td class="sayi" data-l="Stok / kritik">' + sayi(k.miktar) + ' / ' + sayi(k.kritik_stok) + '</td>' +
        '<td data-l="Durum">' + durumRozeti(k.miktar === 0 ? 'Tükendi' : 'Az kaldı') + '</td>' +
        '<td class="sayi oneri" data-l="Önerilen">' + sayi(oneriMiktari(k)) + ' adet</td>' +
      '</tr>'
    ).join('');

    return '<article class="siparis-kart">' +
      '<header class="siparis-bas">' + firmaLogosu(ad) +
        '<div class="bilgi"><h3>' + kacir(ad) + '</h3>' + (kisi ? '<span>' + kisi + '</span>' : '') + '</div>' +
        '<div class="siparis-eylem">' + siparisDugmeleri + eposta + '</div>' +
      '</header>' +
      '<div class="tablo-kutu duz"><table class="yigin siparis-tablo">' +
        '<thead><tr><th>Ürün ve depo</th><th class="sayi">Stok / kritik</th><th>Durum</th><th class="sayi">Önerilen</th></tr></thead>' +
        '<tbody>' + satirlar + '</tbody>' +
        '<tfoot><tr><td colspan="3">Toplam sipariş</td><td class="sayi oneri">' + sayi(toplam) + ' adet</td></tr></tfoot>' +
      '</table></div>' +
    '</article>';
  }).join('') + '</div>';
}

// ---------- Depo karşılaştırması ----------
function depolariCiz(stok, hareket) {
  const yer = document.getElementById('depolar');
  const depolar = [...new Set(stok.map(s => s.depo_adi))].sort((a, b) => a.localeCompare(b, 'tr'));
  if (depolar.length === 0) { yer.innerHTML = bosHtml('Depo yok', 'Depolara stok eklendiğinde burada görünecek.'); return; }

  const bilgi = depolar.map(function (d) {
    const s = stok.filter(x => x.depo_adi === d), h = hareket.filter(x => x.depo_adi === d);
    return {
      ad: d,
      yeterli: s.filter(x => x.durum === 'Yeterli').length,
      az: s.filter(x => x.durum === 'Az kaldı').length,
      yok: s.filter(x => x.durum === 'Tükendi').length,
      kayit: s.length,
      olculer: [
        { ad: 'Toplam stok (adet)', deger: s.reduce((t, x) => t + x.miktar, 0) },
        { ad: 'Kritik seviyedeki ürün', deger: s.filter(x => x.durum !== 'Yeterli').length },
        { ad: 'Giren ürün (adet)', deger: h.filter(x => girisMi(x.hareket_tipi)).reduce((t, x) => t + x.miktar, 0) },
        { ad: 'Çıkan ürün (adet)', deger: h.filter(x => !girisMi(x.hareket_tipi)).reduce((t, x) => t + x.miktar, 0) },
      ],
    };
  });

  // Her ölçünün çubuğu iki depodan büyük olana göre
  const enBuyuk = bilgi[0].olculer.map((_, i) => Math.max(1, ...bilgi.map(b => b.olculer[i].deger)));

  yer.innerHTML = '<div class="karsilastirma">' + bilgi.map(function (b) {
    const parca = (sinif, adet, ad) => adet
      ? '<b class="' + sinif + '" style="flex:' + adet + '" data-ipucu="' + kacir('<b>' + kacir(b.ad) + '</b>' + adet + ' ürün: ' + ad) + '"></b>'
      : '';
    return '<div class="depo-sutun">' +
      '<h3>' + kacir(b.ad) + '</h3>' +
      '<div class="durum-cubugu" role="img" aria-label="' + kacir(b.yeterli + ' yeterli, ' + b.az + ' az kaldı, ' + b.yok + ' tükendi') + '">' +
        parca('iyi', b.yeterli, 'Yeterli') + parca('az', b.az, 'Az kaldı') + parca('yok', b.yok, 'Tükendi') +
      '</div>' +
      '<p class="durum-yazi">' + b.yeterli + ' yeterli, ' + b.az + ' az kaldı, ' + b.yok + ' tükendi</p>' +
      '<dl class="olcu-liste">' + b.olculer.map((o, i) =>
        '<div><dt>' + kacir(o.ad) + '</dt><dd>' + sayi(o.deger) + '</dd>' +
        '<span class="olcu-cubuk"><b style="width:' + (o.deger / enBuyuk[i] * 100) + '%"></b></span></div>'
      ).join('') + '</dl>' +
    '</div>';
  }).join('') + '</div>';
}

// ---------- En hareketli ürünler ----------
function hareketlileriCiz(hareket) {
  const yer = document.getElementById('hareketli');
  const urunler = {};
  hareket.forEach(function (h) {
    const u = urunler[h.urun_adi] || (urunler[h.urun_adi] = { ad: h.urun_adi, giris: 0, cikis: 0 });
    if (girisMi(h.hareket_tipi)) u.giris += h.miktar; else u.cikis += h.miktar;
  });
  const ilkAlti = Object.values(urunler).sort((a, b) => (b.giris + b.cikis) - (a.giris + a.cikis)).slice(0, 6);
  if (ilkAlti.length === 0) { yer.innerHTML = bosHtml('Hareket yok', 'Depoya giriş ya da çıkış olduğunda burada görünecek.'); return; }

  const enBuyuk = Math.max(...ilkAlti.map(u => u.giris + u.cikis));
  yer.innerHTML = '<ol class="hareketli-liste">' + ilkAlti.map(u =>
    '<li>' +
      '<button type="button" class="urun-link" data-urun="' + kacir(u.ad) + '">' + kacir(markaliAd(u.ad)) + '</button>' +
      '<span class="degerler">+' + sayi(u.giris) + ' / −' + sayi(u.cikis) + '</span>' +
      '<span class="yigin-cubuk" style="width:' + ((u.giris + u.cikis) / enBuyuk * 100) + '%">' +
        (u.giris ? '<b class="giris" style="flex:' + u.giris + '" data-ipucu="' + kacir('<b>' + kacir(u.ad) + '</b>' + sayi(u.giris) + ' adet giriş') + '"></b>' : '') +
        (u.cikis ? '<b class="cikis" style="flex:' + u.cikis + '" data-ipucu="' + kacir('<b>' + kacir(u.ad) + '</b>' + sayi(u.cikis) + ' adet çıkış') + '"></b>' : '') +
      '</span>' +
    '</li>'
  ).join('') + '</ol>';
}

// ---------- Tedarikçi risk tablosu ----------
function tedarikciTablosunuCiz(firmalar, stok) {
  const yer = document.getElementById('tedarikci-tablo');
  if (firmalar.length === 0) { yer.innerHTML = bosHtml('Tedarikçi bilgisi yok', 'v_tedarikci_ozet okunamadı.'); return; }

  const depoSayisi = Math.max(1, new Set(stok.map(s => s.depo_adi)).size);
  const sirali = firmalar.slice().sort((a, b) => b.kritik_stok_sayisi - a.kritik_stok_sayisi || a.firma_adi.localeCompare(b.firma_adi, 'tr'));

  const satirlar = sirali.map(function (f) {
    const kayit = f.urun_sayisi * depoSayisi;
    const oran = kayit ? f.kritik_stok_sayisi / kayit : 0;
    return '<tr>' +
      // Dar ekranda Yetkili ve Şehir sütunları gizlenir, firma adının altına yazılır (r-alt)
      '<td data-l="Firma"><span class="firma-adi">' + firmaLogosu(f.firma_adi, 'kucuk') +
        '<span class="firma-metin"><strong>' + kacir(f.firma_adi) + '</strong>' +
        '<small class="r-alt">' + kacir([f.yetkili_adi, f.sehir].filter(Boolean).join(', ')) + '</small></span></span></td>' +
      '<td class="r-genis" data-l="Yetkili">' + kacir(f.yetkili_adi || '') + '</td>' +
      '<td data-l="Telefon">' + (f.telefon ? telefonLinki(f.telefon) : '') + '</td>' +
      '<td class="r-genis" data-l="Şehir">' + kacir(f.sehir || '') + '</td>' +
      '<td class="sayi" data-l="Ürün">' + sayi(f.urun_sayisi) + '</td>' +
      '<td data-l="Kritik stok"><span class="risk' + (f.kritik_stok_sayisi ? ' var' : '') + '">' +
        '<span class="cubuk"><b style="width:' + (oran * 100) + '%"></b></span>' +
        '<span>' + sayi(f.kritik_stok_sayisi) + ' / ' + sayi(kayit) + '</span></span></td>' +
    '</tr>';
  }).join('');

  yer.innerHTML = '<div class="tablo-kutu"><table class="yigin risk-tablo">' +
    '<thead><tr><th>Firma</th><th class="r-genis">Yetkili</th><th>Telefon</th><th class="r-genis">Şehir</th><th class="sayi">Ürün</th><th>Kritik stok kaydı</th></tr></thead>' +
    '<tbody>' + satirlar + '</tbody></table></div>';
}
