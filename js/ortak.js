// ortak.js — Bütün sayfaların ortak kodu (SCRUM-60)
// Supabase bağlantısı, sayfa iskeleti (yan menü), tema, ürün paneli ve yardımcı fonksiyonlar.
// Site veriyi sadece View'lardan okur:
//   v_depo_stok, v_kritik_urunler, v_hareket_gecmisi   (stok ve hareketler)
//   v_tedarikci_ozet                                   (tedarikçi yetkilisi, iletişim, ürün sayıları)
//   v_urun_katalog                                     (marka, kategori, fiyat, açıklama, fotoğraf)
//   v_depo_listesi                                     (giriş yapan kişinin hareket kaydedebileceği depolar)
//   v_ben                                              (giriş yapan kişinin adı ve rolü; henüz yoksa e-posta görünür)
//   v_siparisler                                       (siparişler: firma, depo, ürünler, tutar, durum)
//   v_depo_raporu, v_cok_cikan_urunler, v_hareketsiz_urunler, v_cok_urunlu_tedarikciler   (Raporlar sayfası)
// Formlar tablolara yazar (SCRUM-36, 38, 39, 44, 45):
//   stok_hareketi  -> giriş / çıkış (stoğu Ege'nin trigger'ı günceller)
//   urunler        -> ürün ekleme, düzenleme, silme (sadece yönetici, RLS karar verir)
//   siparis, siparis_detay -> sipariş açma; "Teslim Edildi" yapılınca trigger depoya giriş hareketi ekler

// ---------- Menü ----------
// Yeni bir sayfa eklenince (Raporlar) buraya bir satır eklemek yeterli.
const SAYFALAR = [
  { adres: 'index.html', ad: 'Genel bakış', ikon: 'genel' },
  { adres: 'stok.html', ad: 'Stok', ikon: 'stok' },
  { adres: 'urunler.html', ad: 'Ürünler', ikon: 'urun' },
  { adres: 'hareketler.html', ad: 'Hareketler', ikon: 'hareket' },
  { adres: 'siparisler.html', ad: 'Siparişler', ikon: 'siparis' },
  { adres: 'tedarikciler.html', ad: 'Tedarikçiler', ikon: 'firma' },
  { adres: 'raporlar.html', ad: 'Raporlar', ikon: 'rapor' },
  { adres: 'yonetici.html', ad: 'Yönetici paneli', ikon: 'panel', rol: 'yonetici' },   // sadece yönetici giriş yapınca görünür
];

// ---------- İkonlar (24x24 çizgi ikonlar) ----------
const IKONLAR = {
  genel: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>',
  stok: '<path d="M21 8 12 3 3 8l9 5 9-5Z"/><path d="M3 8v8l9 5 9-5V8"/><path d="M12 13v8"/>',
  hareket: '<path d="M4 8h14"/><path d="m14 4 4 4-4 4"/><path d="M20 16H6"/><path d="m10 12-4 4 4 4"/>',
  yenile: '<path d="M20 12a8 8 0 1 1-2.34-5.66"/><path d="M20 4v5h-5"/>',
  ara: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
  indir: '<path d="M12 4v11"/><path d="m7 10 5 5 5-5"/><path d="M5 20h14"/>',
  ay: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z"/>',
  gunes: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/>',
  kapat: '<path d="M6 6l12 12M18 6 6 18"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  uyari: '<path d="M12 3.5 21.5 20h-19L12 3.5Z"/><path d="M12 10v4.5"/><path d="M12 17.5v.01"/>',
  tamam: '<circle cx="12" cy="12" r="8.5"/><path d="m8.5 12.2 2.4 2.4 4.6-5"/>',
  yok: '<circle cx="12" cy="12" r="8.5"/><path d="m6 6 12 12"/>',
  giris: '<path d="M12 3v11"/><path d="m7 9 5 5 5-5"/><path d="M4 20h16"/>',
  cikis: '<path d="M12 14V3"/><path d="m7 8 5-5 5 5"/><path d="M4 20h16"/>',
  asagi: '<path d="m6 9 6 6 6-6"/>',
  sirala: '<path d="m8 9 4-4 4 4"/><path d="m16 15-4 4-4-4"/>',
  yukari: '<path d="m6 15 6-6 6 6"/>',
  urun: '<path d="M3.5 12.6V4.5a1 1 0 0 1 1-1h8.1l8 8-9 9-8.1-7.9Z"/><circle cx="8.5" cy="8.5" r="1.6"/>',
  firma: '<path d="M4 21V5a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v16"/><path d="M15 10h4a1 1 0 0 1 1 1v10"/><path d="M8 8h3M8 12h3M8 16h3"/><path d="M3 21h18"/>',
  kisi: '<circle cx="12" cy="8" r="3.8"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0"/>',
  telefon: '<path d="M6.5 3.5h3l1.8 4.6-2.3 1.4a11 11 0 0 0 5.5 5.5l1.4-2.3 4.6 1.8v3a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.5 5.7a2 2 0 0 1 2-2.2Z"/>',
  eposta: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 7 8.5 6 8.5-6"/>',
  konum: '<path d="M12 21s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12Z"/><circle cx="12" cy="9" r="2.5"/>',
  panel: '<path d="M4 18a8 8 0 1 1 16 0"/><path d="m12 18 4.2-5"/><circle cx="12" cy="18" r="1.3"/><path d="M6.2 12.3 7.6 13M12 7v1.6M17.8 12.3l-1.4.7"/>',
  web: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.6 2.4 3.8 5.2 3.8 8.5s-1.2 6.1-3.8 8.5M12 3.5C9.4 5.9 8.2 8.7 8.2 12s1.2 6.1 3.8 8.5"/>',
  arti: '<path d="M12 5v14M5 12h14"/>',
  siparis: '<rect x="5.5" y="4.5" width="13" height="16" rx="2"/><path d="M9 4.5v-1h6v1"/><path d="M9 10h6M9 14h6M9 18h3"/>',
  rapor: '<path d="M4 20h16"/><path d="M7 16v-4M12 16V7M17 16v-7"/>',
  saat: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  teslim: '<path d="M3 7h11v9H3z"/><path d="M14 10h4l3 3v3h-7"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>',
  kalem: '<path d="M4 20h4L19 9l-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/>',
  cop: '<path d="M4 7h16"/><path d="M9 7V4.5h6V7"/><path d="m6 7 1 13h10l1-13"/><path d="M10 11v6M14 11v6"/>',
  kilit: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>',
  oturum: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/><path d="m10 16-4-4 4-4"/><path d="M6 12h10"/>',
  yazdir: '<path d="M7 9V4h10v5"/><rect x="3.5" y="9" width="17" height="8" rx="2"/><path d="M7 14h10v6H7z"/>',
};

function ikon(ad, sinif) {
  return '<svg class="ikon' + (sinif ? ' ' + sinif : '') + '" viewBox="0 0 24 24" aria-hidden="true">' + IKONLAR[ad] + '</svg>';
}

// Üst üste dizilmiş üç koli
const LOGO =
  '<svg viewBox="0 0 32 32" aria-hidden="true">' +
    '<rect x="2" y="15.5" width="13" height="13" rx="2.5" fill="#f0b429"/>' +
    '<rect x="17" y="15.5" width="13" height="13" rx="2.5" fill="#46bac5"/>' +
    '<rect class="logo-ust" x="9.5" y="2.5" width="13" height="11.5" rx="2.5" fill="#ffffff"/>' +
  '</svg>';

// ---------- Supabase bağlantısı ----------
const SUPABASE_URL = 'https://fehgmdfjmcfmgyzzcsuc.supabase.co';
const SUPABASE_KEY = 'sb_publishable_xP7ZuGvVx04Zix35DQwdPg_dE7Nk3ID';

// Supabase kütüphanesi internetten yüklenemezse sayfa yine açılsın, sorgular anlaşılır bir hata versin.
const KUTUPHANE_YOK = {
  select: function () { return this; },
  eq: function () { return this; },
  order: function () { return this; },
  insert: function () { return this; },
  update: function () { return this; },
  delete: function () { return this; },
  maybeSingle: function () { return this; },
  then: function (tamam, hata) {
    return Promise.resolve({ data: null, error: { message: 'Supabase kütüphanesi yüklenemedi' } }).then(tamam, hata);
  },
};
// Site sadece giriş yapan kişiye açılır (giriş ekranı). Girişsiz açmak için false yapın.
// Not: veritabanındaki girişsiz okuma izinleri (anon politikaları) ayrıca Supabase'den kaldırılmalı.
const GIRIS_ZORUNLU = window.GIRIS_ZORUNLU !== false;

const db = window.supabase
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY)
  : { from: function () { return KUTUPHANE_YOK; }, auth: null };

// ---------- Tedarikçiler (v_tedarikci_ozet) ----------
// View bulunamazsa Supabase PGRST205 hatası verir; o zaman hata göstermek yerine null döneriz.
function viewYokMu(hata) {
  return !!hata && (hata.code === 'PGRST205' || hata.code === '42P01');
}

async function getirVarsa(sorgu) {
  const { data, error } = await sorgu;
  if (error && viewYokMu(error)) { baglantiDurumu(true); return null; }
  baglantiDurumu(!error);
  if (error) throw error;
  return data;
}

const TEDARIKCI = {};   // firma adı -> { yetkili_adi, telefon, eposta, sehir, web_sitesi, urun_sayisi, kritik_stok_sayisi }
let tedarikciSozu = null;

// v_tedarikci_ozet bir kere çekilir, bütün sayfa aynı veriyi kullanır
function tedarikcileriGetir() {
  if (!tedarikciSozu) {
    tedarikciSozu = getirVarsa(db.from('v_tedarikci_ozet').select('*'))
      .then(function (veri) {
        (veri || []).forEach(function (f) { TEDARIKCI[f.firma_adi] = f; });
        return veri;
      })
      .catch(function () { tedarikciSozu = null; return null; });
  }
  return tedarikciSozu;
}

// ---------- Ürün kataloğu (v_urun_katalog) ----------
const KATALOG = {};     // ürün adı -> { urun_id, urun_marka, kategori, fiyat, aciklama, barkod, foto_url, tedarikci_id, ... }
let katalogSozu = null;

// Veritabanındaki CHECK kuralıyla aynı liste (urunler_kategori_check)
const KATEGORILER = ['Ağ Ürünleri', 'Bilgisayar Bileşenleri', 'Çevre Birimleri', 'Depolama', 'Kablo ve Aksesuar', 'Yazıcı ve Sarf Malzeme'];

// v_urun_katalog bir kere çekilir, bütün sayfa aynı veriyi kullanır
function katalogGetir() {
  if (!katalogSozu) {
    katalogSozu = getirVarsa(db.from('v_urun_katalog').select('*').order('urun_adi'))
      .then(function (veri) {
        Object.keys(KATALOG).forEach(function (k) { delete KATALOG[k]; });
        (veri || []).forEach(function (u) { KATALOG[u.urun_adi] = u; });
        return veri;
      })
      .catch(function () { katalogSozu = null; return null; });
  }
  return katalogSozu;
}

// "Klavye" -> "Logitech Klavye" (marka biliniyorsa)
function markaliAd(ad) {
  const u = KATALOG[ad];
  return u && u.urun_marka ? u.urun_marka + ' ' + ad : ad;
}

function fiyatYaz(fiyat) {
  return new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', maximumFractionDigits: 2 }).format(fiyat);
}

// Ürün fotoğrafı. Fotoğraf yoksa ya da açılmazsa kutu ikonu görünür.
function urunGorseli(ad, sinif) {
  const u = KATALOG[ad];
  const foto = u && u.foto_url
    ? '<img src="' + kacir(u.foto_url) + '" alt="' + kacir(markaliAd(ad)) + '" loading="lazy" onerror="this.remove()">'
    : '';
  return '<span class="gorsel' + (sinif ? ' ' + sinif : '') + '">' + ikon('stok') + foto + '</span>';
}

// Wikimedia Commons fotoğrafının sayfası (lisans ve fotoğrafı çeken kişi orada yazar)
function fotoKaynagi(url) {
  const m = /commons\.wikimedia\.org\/wiki\/Special:FilePath\/([^?]+)/.exec(url || '');
  return m ? 'https://commons.wikimedia.org/wiki/File:' + m[1] : '';
}

// Form kaydedilince bütün sayfa verisi yeniden çekilir
function veriDegisti() {
  katalogSozu = null;
  tedarikciSozu = null;
  document.dispatchEvent(new Event('veri-degisti'));
}

// Bir kayıt başarıyla yazılınca: bildirim, sayfayı yenile, açık olan diğer ekranlara haber ver
// tur: 'hareket' | 'urun' | 'siparis'
function kayitYapildi(mesaj, tur) {
  bildir(mesaj);
  veriDegisti();
  canliYay(tur);
}

// ---------- Canlı güncelleme ----------
// Bir ekranda kayıt yapılınca açık olan diğer ekranlar da kendiliğinden yenilenir.
// Supabase Realtime "broadcast" kanalı kullanılır: veritabanında ayar ya da tablo değişikliği gerektirmez.
// Kanaldan sadece kaydın türü gider (ürün adı, miktar, kişi gitmez); her ekran veriyi yine View'lardan okur.
const EKRAN_KIMLIGI = Math.random().toString(36).slice(2);
const CANLI_MESAJ = {
  hareket: 'Başka bir ekranda stok hareketi kaydedildi',
  urun: 'Başka bir ekranda ürün bilgisi değişti',
  siparis: 'Başka bir ekranda sipariş kaydedildi',
};
let canliKanal = null;

function canliBaglan() {
  if (canliKanal || typeof db.channel !== 'function') return;
  try {
    canliKanal = db.channel('akilli-depo-canli', { config: { broadcast: { self: false } } });
    canliKanal
      .on('broadcast', { event: 'kayit' }, function (m) {
        const p = (m && m.payload) || {};
        if (p.ekran === EKRAN_KIMLIGI || document.getElementById('giris-ekrani')) return;   // giriş ekranındayken sessiz
        bildir((CANLI_MESAJ[p.tur] || 'Başka bir ekranda veriler değişti') + ', sayfa güncellendi.');
        veriDegisti();
      })
      .subscribe(function (durum) {
        const p = document.getElementById('baglanti');
        if (!p) return;
        const acik = durum === 'SUBSCRIBED';
        p.classList.toggle('canli', acik);
        p.title = acik ? 'Canlı güncelleme açık: başka ekranda yapılan kayıtlar burada kendiliğinden görünür.' : '';
      });
  } catch (e) { canliKanal = null; }
}

function canliYay(tur) {
  if (!canliKanal) return;
  try { canliKanal.send({ type: 'broadcast', event: 'kayit', payload: { tur: tur, ekran: EKRAN_KIMLIGI } }); } catch (e) { /* yayın gitmezse sayfa yine çalışır */ }
}

// Sekme uzun süre arkada kaldıysa öne gelince veriler tazelenir
let sonYukleme = Date.now();
document.addEventListener('visibilitychange', function () {
  if (document.visibilityState === 'visible' && Date.now() - sonYukleme > 2 * 60 * 1000) {
    sonYukleme = Date.now();
    veriDegisti();
  }
});

// 02120000001 -> 0212 000 00 01
function telefonYaz(tel) {
  const r = String(tel || '').replace(/\D/g, '');
  return r.length === 11 ? r.slice(0, 4) + ' ' + r.slice(4, 7) + ' ' + r.slice(7, 9) + ' ' + r.slice(9) : String(tel || '');
}

function telefonLinki(tel) {
  return '<a href="tel:' + kacir(String(tel).replace(/\s/g, '')) + '">' + kacir(telefonYaz(tel)) + '</a>';
}

// Firma logosu: adın baş harfleri, her firmaya sabit bir renk
const LOGO_RENKLERI = ['#2a6fc9', '#c8532a', '#0f8a62', '#5a4bd0', '#b83f74', '#2f7a33', '#9a6400', '#c23b3a'];

function firmaLogosu(ad, boyut) {
  const kelimeler = String(ad || '?').trim().split(/\s+/);
  const harfler = (kelimeler[0].charAt(0) + (kelimeler[1] ? kelimeler[1].charAt(0) : kelimeler[0].charAt(1))).toLocaleUpperCase('tr');
  let h = 0;
  for (const c of String(ad)) h = (h * 31 + c.codePointAt(0)) >>> 0;
  return '<span class="firma-logo' + (boyut ? ' ' + boyut : '') + '" style="--logo:' + LOGO_RENKLERI[h % LOGO_RENKLERI.length] + '" aria-hidden="true">' + kacir(harfler) + '</span>';
}

// Tedarikçinin yetkili, telefon, e-posta, şehir ve web bilgileri
function iletisimHtml(f) {
  if (!f) return '';
  const satir = function (ikonAd, icerik) { return icerik ? '<li>' + ikon(ikonAd) + '<span>' + icerik + '</span></li>' : ''; };
  const web = f.web_sitesi ? String(f.web_sitesi).replace(/^https?:\/\//, '') : '';
  const html =
    satir('kisi', f.yetkili_adi ? kacir(f.yetkili_adi) : '') +
    satir('telefon', f.telefon ? telefonLinki(f.telefon) : '') +
    satir('eposta', f.eposta ? '<a href="mailto:' + kacir(f.eposta) + '">' + kacir(f.eposta) + '</a>' : '') +
    satir('konum', f.sehir ? kacir(f.sehir) : '') +
    satir('web', web ? '<a href="https://' + kacir(web) + '" target="_blank" rel="noopener">' + kacir(web) + '</a>' : '');
  return html ? '<ul class="iletisim">' + html + '</ul>' : '';
}

// ---------- Sayfa iskeleti ----------
function iskeletiKur() {
  const simdikiSayfa = location.pathname.split('/').pop() || 'index.html';

  const linkler = SAYFALAR.map(function (s) {
    const aktif = s.adres === simdikiSayfa ? ' aria-current="page"' : '';
    const rol = s.rol && s.adres !== simdikiSayfa ? ' data-rol="' + s.rol + '" hidden' : (s.rol ? ' data-rol="' + s.rol + '"' : '');
    return '<a href="' + s.adres + '"' + aktif + rol + '>' + ikon(s.ikon) + '<span>' + s.ad + '</span></a>';
  }).join('');

  const yan = document.getElementById('yan');
  yan.innerHTML =
    '<a class="marka" href="index.html">' + LOGO + '<span>Akıllı Depo</span></a>' +
    '<button class="hizli-ara-dugme" id="hizli-ara-dugme" type="button" aria-label="Hızlı arama (' + KISAYOL + ')">' + ikon('ara') +
      '<span>Ara</span><kbd>' + KISAYOL + '</kbd></button>' +
    '<button class="menu-ac" id="menu-ac" type="button" aria-label="Menüyü aç" aria-expanded="false" aria-controls="ana-menu">' + ikon('menu') + '</button>' +
    '<nav class="ana-menu" id="ana-menu" aria-label="Sayfalar">' + linkler + '</nav>' +
    '<div class="menu-alt">' +
      '<div class="hesap" id="hesap"></div>' +
      '<p class="baglanti" id="baglanti" aria-live="polite"><span class="nokta"></span><span id="baglanti-yazi">Supabase\'e bağlanıyor</span></p>' +
      '<button class="tema-dugme" id="tema-dugme" type="button"></button>' +
    '</div>';

  // Telefonda menüyü aç/kapat
  document.getElementById('menu-ac').addEventListener('click', function () {
    const acik = yan.classList.toggle('acik');
    this.setAttribute('aria-expanded', acik ? 'true' : 'false');
    this.setAttribute('aria-label', acik ? 'Menüyü kapat' : 'Menüyü aç');
    this.innerHTML = ikon(acik ? 'kapat' : 'menu');
  });

  // Açık / koyu tema
  const temaDugme = document.getElementById('tema-dugme');
  temaDugme.addEventListener('click', function () {
    const yeni = aktifTema() === 'koyu' ? 'acik' : 'koyu';
    document.documentElement.dataset.tema = yeni;
    try { localStorage.setItem('tema', yeni); } catch (e) { /* tarayıcı izin vermezse sorun değil */ }
    temaDugmesiniGuncelle();
  });
  temaDugmesiniGuncelle();

  document.getElementById('hizli-ara-dugme').addEventListener('click', hizliAramaAc);

  // Yazdırılan sayfanın üstünde site adı ve tarih
  const icerik = document.querySelector('.icerik');
  if (icerik) {
    icerik.insertAdjacentHTML('afterbegin', '<p class="yazdir-bilgi" id="yazdir-bilgi"></p>');
    window.addEventListener('beforeprint', function () {
      const kim = OTURUM.ben && OTURUM.ben.ad_soyad ? ', ' + OTURUM.ben.ad_soyad : '';
      document.getElementById('yazdir-bilgi').textContent = 'Akıllı Depo' + kim + ', ' + gunYaz(new Date()) + ' ' + saatYaz(new Date());
    });
  }

  // Site internetten açılınca (GitHub Pages) telefona uygulama gibi eklenebilir.
  // Dosyadan (file://) açılınca tarayıcı manifest dosyasını okuyamaz, o yüzden eklenmez.
  if (/^https?:$/.test(location.protocol) && !document.querySelector('link[rel="manifest"]')) {
    const m = document.createElement('link');
    m.rel = 'manifest';
    m.href = 'manifest.webmanifest';
    document.head.appendChild(m);
  }

  panelHazirla();
  ipucuHazirla();
  hizliAramaHazirla();
  girisKapisi();
  oturumuGetir();
  canliBaglan();
}

function aktifTema() {
  const t = document.documentElement.dataset.tema;
  if (t === 'acik' || t === 'koyu') return t;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'koyu' : 'acik';
}

function temaDugmesiniGuncelle() {
  const koyu = aktifTema() === 'koyu';
  document.getElementById('tema-dugme').innerHTML = ikon(koyu ? 'gunes' : 'ay') + '<span>' + (koyu ? 'Açık temaya geç' : 'Koyu temaya geç') + '</span>';
  // Tarayıcının üst çubuğu (Safari, telefon) seçilen temanın zemin rengini alsın
  const zemin = getComputedStyle(document.documentElement).getPropertyValue('--zemin').trim();
  document.querySelectorAll('meta[name="theme-color"]').forEach(m => m.setAttribute('content', zemin));
}

// ---------- Veri çekme ----------
// Her sorgu bu fonksiyondan geçer: hata varsa yakalar, yan menüdeki bağlantı durumunu günceller.
async function getir(sorgu) {
  const { data, error } = await sorgu;
  baglantiDurumu(!error);
  if (error) throw error;
  return data;
}

function baglantiDurumu(basarili) {
  const p = document.getElementById('baglanti');
  if (!p) return;
  p.classList.toggle('bagli', basarili);
  p.classList.toggle('hata', !basarili);
  document.getElementById('baglanti-yazi').textContent = basarili
    ? 'Supabase bağlı, ' + saatYaz(new Date())
    : 'Supabase\'e ulaşılamadı';
}

function guncellemeYaz() {
  sonYukleme = Date.now();
  const el = document.getElementById('guncelleme');
  if (el) el.textContent = 'Son güncelleme ' + saatYaz(new Date());
}

// Sayfa başlığındaki Yenile düğmesi
function yenileDugmesi(yukleFonksiyonu) {
  const b = document.getElementById('yenile');
  b.innerHTML = ikon('yenile') + '<span>Yenile</span>';
  b.addEventListener('click', async function () {
    b.classList.add('donuyor');
    b.disabled = true;
    try { await yukleFonksiyonu(); } finally {
      b.classList.remove('donuyor');
      b.disabled = false;
    }
  });
}

// ---------- Biçimlendirme ----------
const sayiBicimi = new Intl.NumberFormat('tr-TR');

function sayi(n) { return sayiBicimi.format(n); }

// Veritabanından gelen yazıyı HTML'e koymadan önce güvenli hale getirir.
function kacir(deger) {
  return String(deger ?? '').replace(/[&<>"']/g, function (k) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[k];
  });
}

function saatYaz(t) {
  return new Date(t).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
}

function gunYaz(t) {   // 18 Kasım 2026 Çarşamba
  return new Date(t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', weekday: 'long' });
}

function kisaTarih(t) { // 18 Kas 18:43
  return new Date(t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' }) + ' ' + saatYaz(t);
}

// ---------- Durumlar ----------
const DURUMLAR = {
  'Tükendi': { sinif: 'yok', ikon: 'yok', sira: 0 },
  'Az kaldı': { sinif: 'az', ikon: 'uyari', sira: 1 },
  'Yeterli': { sinif: 'iyi', ikon: 'tamam', sira: 2 },
};

function durumBilgisi(durum) {
  return DURUMLAR[durum] || { sinif: '', ikon: 'tamam', sira: 3 };
}

function durumRozeti(durum) {
  const d = durumBilgisi(durum);
  return '<span class="rozet ' + d.sinif + '">' + ikon(d.ikon) + kacir(durum) + '</span>';
}

function girisMi(tip) { return tip === 'giriş'; }

function yonIkonu(tip) {
  const g = girisMi(tip);
  return '<span class="yon ' + (g ? 'giris' : 'cikis') + '" title="' + (g ? 'Giriş' : 'Çıkış') + '">' + ikon(g ? 'giris' : 'cikis') + '</span>';
}

function hareketMiktari(tip, miktar) {
  const g = girisMi(tip);
  return '<span class="miktar ' + (g ? 'giris' : 'cikis') + '">' + (g ? '+' : '−') + sayi(miktar) +
    '<span class="gizli"> adet ' + (g ? 'giriş' : 'çıkış') + '</span></span>';
}

// Bir stok hareketini liste satırı olarak çizer
function hareketSatiri(h, secenek) {
  secenek = secenek || {};
  const g = girisMi(h.hareket_tipi);
  const ust = secenek.urunGizle
    ? '<span class="ust">' + (g ? 'Depoya giriş' : 'Depodan çıkış') + '</span>'
    : '<button type="button" class="urun-link ust" data-urun="' + kacir(h.urun_adi) + '">' + kacir(markaliAd(h.urun_adi)) + '</button>';
  const zaman = secenek.sadeceSaat ? saatYaz(h.olusturulma_tarihi) : kisaTarih(h.olusturulma_tarihi);
  return '<li class="hareket">' + yonIkonu(h.hareket_tipi) +
    '<div>' + ust + '<span class="alt">' + kacir(h.depo_adi) + ', ' + kacir(zaman) + '</span></div>' +
    hareketMiktari(h.hareket_tipi, h.miktar) + '</li>';
}

// ---------- Yükleniyor / boş / hata ----------
function yukleniyorHtml(satir) {
  let s = '';
  for (let i = 0; i < (satir || 4); i++) s += '<div class="iskelet"></div>';
  return '<div class="iskelet-liste" aria-label="Yükleniyor">' + s + '</div>';
}

// eylem: boş ekranda ne yapılacağını gösteren düğme ya da link (HTML, isteğe bağlı)
function bosHtml(baslik, yazi, eylem) {
  return '<div class="bos-durum"><strong>' + kacir(baslik) + '</strong>' + kacir(yazi) +
    (eylem ? '<div class="bos-eylem">' + eylem + '</div>' : '') + '</div>';
}

// Giriş ya da yetki gereken ekran (kilit ikonu, açıklama ve düğmeler)
function kilitliHtml(baslik, yazi, eylem) {
  return '<div class="panel yalniz-yonetici"><span class="kilit-isareti">' + ikon('kilit') + '</span>' + bosHtml(baslik, yazi, eylem) + '</div>';
}

function hataGoster(yer, hata, tekrarDene) {
  yer.innerHTML =
    '<div class="hata-durum" role="alert"><div><strong>Veriler yüklenemedi</strong>' +
    '<span>' + kacir(hata && hata.message ? hata.message : 'Bilinmeyen hata') + '. İnternet bağlantısını kontrol edip tekrar deneyin.</span></div>' +
    '<button class="dugme" type="button">' + ikon('yenile') + '<span>Tekrar dene</span></button></div>';
  const tekrar = window.supabase ? tekrarDene : function () { location.reload(); };
  if (tekrar) yer.querySelector('button').addEventListener('click', tekrar);
}

// ---------- CSV (Excel) olarak indirme ----------
function csvIndir(dosyaAdi, basliklar, satirlar) {
  const hucre = function (v) {
    const s = String(v ?? '');
    return /[";\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  const metin = [basliklar].concat(satirlar).map(r => r.map(hucre).join(';')).join('\r\n');
  const blob = new Blob(['﻿' + metin], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = dosyaAdi;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// ---------- İpucu (üstüne gelince çıkan küçük kutu) ----------
// data-ipucu özelliği olan her öğe için çalışır.
function ipucuHazirla() {
  const ip = document.createElement('div');
  ip.className = 'ipucu';
  ip.setAttribute('role', 'tooltip');
  document.body.appendChild(ip);

  function goster(el) {
    ip.innerHTML = el.dataset.ipucu;
    ip.classList.add('gorunur');
    const k = el.getBoundingClientRect();
    const g = ip.offsetWidth, y = ip.offsetHeight;
    let sol = k.left + k.width / 2 - g / 2;
    sol = Math.max(8, Math.min(sol, window.innerWidth - g - 8));
    let ust = k.top - y - 8;
    if (ust < 8) ust = k.bottom + 8;
    ip.style.left = sol + 'px';
    ip.style.top = ust + 'px';
  }
  function gizle() { ip.classList.remove('gorunur'); }

  document.addEventListener('mouseover', function (e) {
    const el = e.target.closest('[data-ipucu]');
    if (el) goster(el);
  });
  document.addEventListener('mouseout', function (e) {
    const el = e.target.closest('[data-ipucu]');
    if (el && !el.contains(e.relatedTarget)) gizle();
  });
  document.addEventListener('focusin', function (e) {
    const el = e.target.closest('[data-ipucu]');
    if (el) goster(el); else gizle();
  });
  window.addEventListener('scroll', gizle, true);
}

// ---------- Ürün paneli ----------
// Sayfadaki herhangi bir ürün adına (data-urun) tıklanınca sağdan açılır.
// Ürünün depolardaki stoğunu (v_depo_stok) ve hareket geçmişini (v_hareket_gecmisi) gösterir.
// ---------- Hızlı arama (Ctrl+K / ⌘K) ----------
// Her sayfadan ürün, tedarikçi, sayfa ve işlem aranır. Veri: v_urun_katalog, v_tedarikci_ozet (View'lar).
const MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
const KISAYOL = MAC ? '⌘K' : 'Ctrl K';

// "Kulaklık" ile "kulaklik" aynı sayılsın
function duzYazi(t) {
  const harf = { 'ç': 'c', 'ğ': 'g', 'ı': 'i', 'ö': 'o', 'ş': 's', 'ü': 'u', 'â': 'a', 'î': 'i', 'û': 'u' };
  return String(t == null ? '' : t).toLocaleLowerCase('tr').replace(/[çğıöşüâîû]/g, c => harf[c]);
}

function hizliAramaHazirla() {
  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && (e.key === 'k' || e.key === 'K')) {
      e.preventDefault();
      hizliAramaAc();
    }
  });
}

// Aranabilecek her şey: { grup, baslik, alt, gorsel, anahtar, calistir }
function hizliAramaOgeleri() {
  const ogeler = [];
  const simdiki = location.pathname.split('/').pop() || 'index.html';

  SAYFALAR.forEach(function (s) {
    if (s.rol && !(OTURUM.ben && OTURUM.ben.rol === s.rol)) return;
    ogeler.push({
      grup: 'Sayfalar', baslik: s.ad, alt: s.adres === simdiki ? 'Şu an buradasın' : '',
      gorsel: '<span class="ha-ikon">' + ikon(s.ikon) + '</span>', anahtar: duzYazi(s.ad + ' sayfa'),
      calistir: function () { location.href = s.adres; },
    });
  });

  const koyu = aktifTema() === 'koyu';
  const islemler = [
    { ad: 'Giriş / çıkış kaydet', alt: 'Depoya gelen ya da çıkan ürünü yaz', ikon: 'hareket', ek: 'stok hareket giris cikis', f: function () { hareketFormunuAc({}); } },
    { ad: 'Yeni sipariş', alt: 'Tedarikçiye sipariş aç', ikon: 'siparis', ek: 'siparis ver ac', f: function () { siparisFormunuAc(); } },
  ];
  if (urunYetkisiVar()) islemler.push({ ad: 'Yeni ürün', alt: 'Kataloğa ürün ekle', ikon: 'arti', ek: 'urun ekle', f: function () { urunFormunuAc(); } });
  islemler.push({ ad: koyu ? 'Açık temaya geç' : 'Koyu temaya geç', alt: 'Görünümü değiştir', ikon: koyu ? 'gunes' : 'ay', ek: 'tema karanlik gece gunduz', f: function () { document.getElementById('tema-dugme').click(); } });
  islemler.push(OTURUM.kullanici
    ? { ad: 'Çıkış yap', alt: (OTURUM.ben && OTURUM.ben.ad_soyad) || OTURUM.kullanici.email || '', ikon: 'oturum', ek: 'oturum kapat', f: cikisYap }
    : { ad: 'Giriş yap', alt: 'Yönetici ya da depo görevlisi hesabıyla', ikon: 'kilit', ek: 'oturum ac hesap', f: function () { girisIste(); } });
  islemler.forEach(function (i) {
    ogeler.push({ grup: 'İşlemler', baslik: i.ad, alt: i.alt, gorsel: '<span class="ha-ikon">' + ikon(i.ikon) + '</span>', anahtar: duzYazi(i.ad + ' ' + i.ek), calistir: i.f });
  });

  Object.keys(KATALOG).sort((a, b) => a.localeCompare(b, 'tr')).forEach(function (ad) {
    const u = KATALOG[ad];
    ogeler.push({
      grup: 'Ürünler', baslik: markaliAd(ad),
      alt: [u.kategori, u.fiyat != null ? fiyatYaz(u.fiyat) : '', u.tedarikci].filter(Boolean).join(', '),
      gorsel: urunGorseli(ad),
      anahtar: duzYazi([u.urun_marka, ad, u.kategori, u.tedarikci, u.barkod].join(' ')),
      calistir: function () { urunPaneliniAc(ad); },
    });
  });

  Object.keys(TEDARIKCI).sort((a, b) => a.localeCompare(b, 'tr')).forEach(function (ad) {
    const f = TEDARIKCI[ad];
    ogeler.push({
      grup: 'Tedarikçiler', baslik: ad,
      alt: [f.yetkili_adi, f.sehir, f.telefon ? telefonYaz(f.telefon) : ''].filter(Boolean).join(', '),
      gorsel: firmaLogosu(ad),
      anahtar: duzYazi([ad, f.yetkili_adi, f.sehir, f.eposta].join(' ')),
      calistir: function () { location.href = 'tedarikciler.html?ara=' + encodeURIComponent(ad); },
    });
  });
  return ogeler;
}

// Eşleşen kısmı kalın göster (duzYazi harf sayısını değiştirmez, konumlar aynı kalır)
function vurgula(metin, aranan) {
  if (!aranan) return kacir(metin);
  const i = duzYazi(metin).indexOf(aranan);
  if (i < 0) return kacir(metin);
  return kacir(metin.slice(0, i)) + '<mark>' + kacir(metin.slice(i, i + aranan.length)) + '</mark>' + kacir(metin.slice(i + aranan.length));
}

function hizliAramaAc() {
  if (document.getElementById('hizli-arama')) return;
  const d = document.createElement('dialog');
  d.id = 'hizli-arama';
  d.className = 'pencere hizli-arama';
  d.setAttribute('aria-label', 'Hızlı arama');
  d.innerHTML =
    '<div class="ha-bas">' + ikon('ara') +
      '<input id="ha-girdi" type="text" role="combobox" aria-label="Ürün, tedarikçi ya da sayfa ara" aria-expanded="true" aria-controls="ha-sonuc" aria-autocomplete="list" placeholder="Ürün, tedarikçi ya da sayfa ara" autocomplete="off" spellcheck="false">' +
      '<button class="kapat" type="button" data-kapat aria-label="Aramayı kapat">' + ikon('kapat') + '</button>' +
    '</div>' +
    '<div class="ha-sonuc" id="ha-sonuc" role="listbox" aria-label="Sonuçlar"></div>' +
    '<div class="ha-alt" aria-hidden="true"><span><kbd>↑</kbd><kbd>↓</kbd> seç</span><span><kbd>Enter</kbd> aç</span><span><kbd>Esc</kbd> kapat</span></div>';
  document.body.appendChild(d);

  const girdi = d.querySelector('#ha-girdi');
  const sonuc = d.querySelector('#ha-sonuc');
  let gorunen = [];
  let secili = 0;
  let yuklendi = false;

  function ciz() {
    const aranan = duzYazi(girdi.value.trim());
    const hepsi = hizliAramaOgeleri();
    if (!aranan) {
      gorunen = hepsi.filter(o => o.grup === 'İşlemler').concat(hepsi.filter(o => o.grup === 'Sayfalar'));
    } else {
      const kelimeler = aranan.split(/\s+/);
      const SINIR = { 'Ürünler': 8, 'Tedarikçiler': 5, 'Sayfalar': 8, 'İşlemler': 6 };
      const sayac = {};
      gorunen = hepsi
        .filter(o => kelimeler.every(k => o.anahtar.includes(k)))
        .map(function (o) {
          // Başlığın başıyla eşleşen en üste
          const b = duzYazi(o.baslik);
          o.puan = b.startsWith(aranan) ? 0 : b.split(/\s+/).some(k => k.startsWith(kelimeler[0])) ? 1 : 2;
          return o;
        })
        .filter(o => (sayac[o.grup] = (sayac[o.grup] || 0) + 1) <= SINIR[o.grup] || o.puan === 0);
      // Adıyla eşleşen grup öne çıkar ("başkent" yazınca önce firma, sonra ürünleri)
      const SIRA = ['Ürünler', 'Tedarikçiler', 'Sayfalar', 'İşlemler'];
      const enIyi = {};
      gorunen.forEach(o => { enIyi[o.grup] = Math.min(enIyi[o.grup] ?? 9, o.puan); });
      gorunen.sort((a, b) => enIyi[a.grup] - enIyi[b.grup] || SIRA.indexOf(a.grup) - SIRA.indexOf(b.grup) || a.puan - b.puan);
      const sayac2 = {};
      gorunen = gorunen.filter(o => (sayac2[o.grup] = (sayac2[o.grup] || 0) + 1) <= SINIR[o.grup]);
    }
    secili = Math.min(secili, Math.max(0, gorunen.length - 1));

    if (!gorunen.length) {
      sonuc.innerHTML = '<div class="ha-bos"><strong>"' + kacir(girdi.value.trim()) + '" için sonuç yok</strong>' +
        (yuklendi ? 'Ürün adını, markayı ya da firma adını farklı yazmayı dene.' : 'Ürünler ve tedarikçiler yükleniyor…') + '</div>';
      girdi.removeAttribute('aria-activedescendant');
      return;
    }
    let grup = '';
    sonuc.innerHTML = gorunen.map(function (o, i) {
      const bas = o.grup !== grup ? '<div class="ha-grup" role="presentation">' + o.grup + '</div>' : '';
      grup = o.grup;
      return bas + '<div class="ha-secenek" role="option" id="ha-' + i + '" data-i="' + i + '" aria-selected="' + (i === secili) + '">' +
        o.gorsel + '<span class="ha-metin"><b>' + vurgula(o.baslik, aranan) + '</b>' + (o.alt ? '<small>' + kacir(o.alt) + '</small>' : '') + '</span>' +
        '<span class="ha-git" aria-hidden="true">' + ikon('asagi') + '</span></div>';
    }).join('');
    seciliyiGoster();
  }

  function seciliyiGoster() {
    sonuc.querySelectorAll('.ha-secenek').forEach(el => el.setAttribute('aria-selected', String(Number(el.dataset.i) === secili)));
    const el = sonuc.querySelector('#ha-' + secili);
    if (el) { girdi.setAttribute('aria-activedescendant', el.id); el.scrollIntoView({ block: 'nearest' }); }
  }

  function calistir(i) {
    const o = gorunen[i];
    if (!o) return;
    d.close();
    o.calistir();
  }

  girdi.addEventListener('input', function () { secili = 0; ciz(); });
  girdi.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!gorunen.length) return;
      secili = (secili + (e.key === 'ArrowDown' ? 1 : -1) + gorunen.length) % gorunen.length;
      seciliyiGoster();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      calistir(secili);
    }
  });
  sonuc.addEventListener('mousemove', function (e) {
    const el = e.target.closest('.ha-secenek');
    if (el && Number(el.dataset.i) !== secili) { secili = Number(el.dataset.i); seciliyiGoster(); }
  });
  sonuc.addEventListener('click', function (e) {
    const el = e.target.closest('.ha-secenek');
    if (el) calistir(Number(el.dataset.i));
  });
  d.addEventListener('click', function (e) { if (e.target === d || e.target.closest('[data-kapat]')) d.close(); });
  d.addEventListener('close', function () {
    d.remove();
    if (!document.getElementById('cekmece').classList.contains('acik') && !document.querySelector('dialog[open]')) document.body.classList.remove('kilitli');
  });

  document.body.classList.add('kilitli');
  d.showModal();
  girdi.focus();
  ciz();

  // Ürünler ve tedarikçiler gelince liste yenilenir
  Promise.all([katalogGetir(), tedarikcileriGetir(), oturumuGetir()]).then(function () {
    yuklendi = true;
    if (d.open) ciz();
  }, function () { yuklendi = true; });
}

// ---------- Raf etiketi (Code 128 barkod) ----------
// Her desen: bar, boşluk, bar, boşluk, bar, boşluk genişlikleri (modül). 0-102 veri, 103-105 başlangıç (A, B, C), 106 bitiş.
const KOD128 = ('212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 ' +
  '123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 ' +
  '131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 ' +
  '213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 ' +
  '112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 ' +
  '421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112').split(' ');

// Çift sayıda rakamdan oluşan barkod C kümesiyle (iki rakam tek sembol), diğerleri B kümesiyle yazılır
function kod128Degerleri(metin) {
  const s = String(metin);
  let d;
  if (/^\d+$/.test(s) && s.length >= 4 && s.length % 2 === 0) {
    d = [105];
    for (let i = 0; i < s.length; i += 2) d.push(Number(s.slice(i, i + 2)));
  } else {
    d = [104];
    for (const h of s) {
      const c = h.charCodeAt(0);
      if (c < 32 || c > 126) return null;
      d.push(c - 32);
    }
  }
  let toplam = d[0];
  for (let i = 1; i < d.length; i++) toplam += d[i] * i;
  d.push(toplam % 103, 106);
  return d;
}

function barkodSvg(metin) {
  const d = kod128Degerleri(metin);
  if (!d) return '';
  let x = 10;   // soldan ve sağdan 10 modül boşluk (okuyucu için)
  let yol = '';
  d.forEach(function (v) {
    KOD128[v].split('').forEach(function (g, i) {
      const w = Number(g);
      if (i % 2 === 0) yol += 'M' + x + ' 0h' + w + 'v40h-' + w + 'z';
      x += w;
    });
  });
  return '<svg class="barkod" viewBox="0 0 ' + (x + 10) + ' 40" preserveAspectRatio="none" shape-rendering="crispEdges" role="img" aria-label="Barkod ' + kacir(metin) + '">' +
    '<path d="' + yol + '" fill="currentColor"/></svg>';
}

function etiketHtml(u, fiyatli) {
  return '<div class="etiket">' +
    '<span class="et-marka">' + kacir(u.urun_marka || '') + '</span>' +
    '<strong class="et-ad">' + kacir(u.urun_adi) + '</strong>' +
    (u.barkod ? '<span class="et-barkod">' + barkodSvg(u.barkod) + '</span><span class="et-kod">' + kacir(u.barkod) + '</span>' : '<span class="et-kod yok">Barkod yok</span>') +
    '<span class="et-alt"><span>' + kacir(u.kategori || '') + '</span>' +
      (fiyatli && u.fiyat != null ? '<b>' + fiyatYaz(u.fiyat) + '</b>' : '') + '</span>' +
  '</div>';
}

// Etiketleri yazdırma görünümüne koyar, yazdırma penceresi kapanınca kaldırır (css: html.etiket-modu)
function etiketleriYazdir(urunler, ayar) {
  const eski = document.getElementById('etiket-sayfasi');
  if (eski) eski.remove();
  const kutu = document.createElement('div');
  kutu.id = 'etiket-sayfasi';
  kutu.className = 'etiket-sayfasi';
  let html = '';
  urunler.forEach(function (u) { for (let i = 0; i < ayar.adet; i++) html += etiketHtml(u, ayar.fiyat); });
  kutu.innerHTML = html;
  document.body.appendChild(kutu);
  const kok = document.documentElement;
  kok.classList.add('etiket-modu');
  function temizle() {
    kok.classList.remove('etiket-modu');
    kutu.remove();
    window.removeEventListener('afterprint', temizle);
  }
  window.addEventListener('afterprint', temizle);
  setTimeout(function () { window.print(); }, 60);
}

// Raf etiketi penceresi: kaç etiket, fiyat yazılsın mı, ilk etiketin önizlemesi
function etiketPenceresiniAc(urunler, aciklama) {
  if (!urunler.length) { bildir('Etiket için önce listede en az bir ürün olmalı.', 'hata'); return; }
  const d = pencereAc({
    ust: 'Raf etiketi',
    baslik: 'Etiket yazdır',
    govde:
      '<form class="form" novalidate>' +
        '<p class="form-aciklama">' + kacir(aciklama) + ' A4 kağıda 3 sütun, 8 satır (sayfada 24 etiket) basılır; kesme çizgileri görünür.</p>' +
        '<div class="etiket-onizleme" aria-label="İlk etiketin önizlemesi">' + etiketHtml(urunler[0], true) + '</div>' +
        '<div class="form-izgara">' +
          alan({ ad: 'adet', etiket: 'Her üründen kaç etiket', tur: 'number', zorunlu: true, deger: 1, ek: ' min="1" max="24" step="1" inputmode="numeric"' }) +
          '<div class="alan"><span class="alan-etiket">Fiyat</span>' +
            '<label class="onay"><input type="checkbox" name="fiyat" checked><span>Etikette fiyat yazsın</span></label></div>' +
        '</div>' +
        '<p class="etiket-sayisi" aria-live="polite"></p>' +
        formAlti('Yazdır') +
      '</form>',
  });
  const form = d.querySelector('form');
  const onizleme = form.querySelector('.etiket-onizleme');
  function guncelle() {
    const adet = parseInt(form.elements.adet.value, 10);
    const toplam = adet > 0 ? adet * urunler.length : 0;
    form.querySelector('.etiket-sayisi').textContent = toplam
      ? 'Toplam ' + sayi(toplam) + ' etiket, ' + sayi(Math.ceil(toplam / 24)) + ' sayfa.'
      : '';
    onizleme.innerHTML = etiketHtml(urunler[0], form.elements.fiyat.checked);
  }
  form.addEventListener('input', guncelle);
  form.addEventListener('change', guncelle);
  guncelle();
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    hatalariTemizle(form);
    const adet = Number(form.elements.adet.value);
    if (!Number.isInteger(adet) || adet < 1 || adet > 24) {
      alanHatasi(form, 'adet', '1 ile 24 arasında bir tam sayı yaz.');
      ilkHataliyaOdaklan(form);
      return;
    }
    const fiyat = form.elements.fiyat.checked;
    d.close();
    etiketleriYazdir(urunler, { adet: adet, fiyat: fiyat });
  });
}

let panelOncekiOdak = null;

function panelHazirla() {
  document.body.insertAdjacentHTML('beforeend',
    '<div class="perde" id="perde"></div>' +
    '<aside class="cekmece" id="cekmece" role="dialog" aria-modal="true" aria-labelledby="cekmece-baslik">' +
      '<div class="cekmece-bas">' +
        '<div><p class="cekmece-ust" id="cekmece-ust"></p><h2 id="cekmece-baslik"></h2></div>' +
        '<button class="kapat" id="cekmece-kapat" type="button" aria-label="Paneli kapat">' + ikon('kapat') + '</button>' +
      '</div>' +
      '<div class="cekmece-govde" id="cekmece-govde"></div>' +
    '</aside>');

  document.getElementById('perde').addEventListener('click', paneliKapat);
  document.getElementById('cekmece-kapat').addEventListener('click', paneliKapat);
  document.addEventListener('keydown', function (e) {
    // Panelin üstünde bir form penceresi açıksa Esc önce pencereyi kapatır
    if (e.key === 'Escape' && !document.querySelector('dialog[open]') &&
        document.getElementById('cekmece').classList.contains('acik')) paneliKapat();
  });
  document.addEventListener('click', function (e) {
    // Ürün adına tıklanınca paneli aç (panelin kendi içindeki tıklamalar hariç)
    const el = e.target.closest('[data-urun]');
    if (el && !el.closest('#cekmece')) urunPaneliniAc(el.dataset.urun);
  });
}

async function urunPaneliniAc(urunAdi) {
  const cekmece = document.getElementById('cekmece');
  const govde = document.getElementById('cekmece-govde');
  if (!cekmece.classList.contains('acik')) panelOncekiOdak = document.activeElement;

  cekmece.dataset.acikUrun = urunAdi;
  document.getElementById('cekmece-baslik').textContent = urunAdi;
  document.getElementById('cekmece-ust').textContent = 'Ürün';
  govde.innerHTML = yukleniyorHtml(6);
  cekmece.classList.add('acik');
  document.getElementById('perde').classList.add('acik');
  document.body.classList.add('kilitli');
  document.getElementById('cekmece-kapat').focus();

  try {
    const sonuclar = await Promise.all([
      getir(db.from('v_depo_stok').select('*').eq('urun_adi', urunAdi).order('depo_adi')),
      getir(db.from('v_hareket_gecmisi').select('*').eq('urun_adi', urunAdi).order('olusturulma_tarihi', { ascending: false })),
      tedarikcileriGetir(),
      katalogGetir(),
    ]);
    if (cekmece.dataset.acikUrun !== urunAdi) return; // bu arada başka ürün açıldı

    const stoklar = sonuclar[0], hareketler = sonuclar[1];
    const ilk = stoklar[0] || {};
    const bilgi = KATALOG[urunAdi] || {};
    const firmaAdi = bilgi.tedarikci || ilk.tedarikci || '';
    const firma = TEDARIKCI[firmaAdi];
    const toplam = stoklar.reduce((t, s) => t + s.miktar, 0);
    const giris = hareketler.filter(h => girisMi(h.hareket_tipi)).reduce((t, h) => t + h.miktar, 0);
    const cikis = hareketler.filter(h => !girisMi(h.hareket_tipi)).reduce((t, h) => t + h.miktar, 0);

    document.getElementById('cekmece-baslik').textContent = markaliAd(urunAdi);
    document.getElementById('cekmece-ust').textContent = bilgi.kategori || (firmaAdi ? 'Tedarikçi: ' + firmaAdi : 'Ürün');

    // Fotoğraf ve açıklama (v_urun_katalog)
    const kaynak = fotoKaynagi(bilgi.foto_url);
    const ust = bilgi.foto_url || bilgi.aciklama
      ? '<div class="panel-urun">' +
          (bilgi.foto_url ? urunGorseli(urunAdi, 'buyuk') : '') +
          (bilgi.aciklama ? '<p class="aciklama-yazi">' + kacir(bilgi.aciklama) + '</p>' : '') +
          (kaynak ? '<p class="foto-kaynak"><a href="' + kacir(kaynak) + '" target="_blank" rel="noopener">Fotoğraf: Wikimedia Commons</a></p>' : '') +
        '</div>'
      : '';

    // Bu ürün için stok hareketi ve düzenleme düğmeleri
    const eylem =
      '<div class="panel-eylem">' +
        '<button type="button" class="dugme kucuk" id="panel-hareket">' + ikon('hareket') + '<span>Giriş / çıkış kaydet</span></button>' +
        (bilgi.urun_id && urunYetkisiVar()
          ? '<button type="button" class="dugme kucuk" id="panel-duzenle">' + ikon('kalem') + '<span>Ürünü düzenle</span></button>'
          : '') +
      '</div>';

    const kartlar = stoklar.map(s =>
      '<div class="depo-karti ' + durumBilgisi(s.durum).sinif + '">' +
        '<span class="ad">' + kacir(s.depo_adi) + '</span>' +
        '<span class="deger">' + sayi(s.miktar) + ' <small>adet</small></span>' +
        durumRozeti(s.durum) +
      '</div>'
    ).join('');

    const liste = hareketler.length
      ? '<ul class="hareket-liste">' + hareketler.map(h => hareketSatiri(h, { urunGizle: true })).join('') + '</ul>'
      : bosHtml('Hareket yok', 'Bu ürün için kayıtlı giriş ya da çıkış yok.');

    const tedarikciKutusu = firmaAdi
      ? '<h3 class="ara-baslik">Tedarikçi</h3>' +
        '<div class="tedarikci-kutu">' +
          '<div class="tedarikci-bas">' + firmaLogosu(firmaAdi) + '<div><strong>' + kacir(firmaAdi) + '</strong>' +
          (firma && firma.sehir ? '<span>' + kacir(firma.sehir) + '</span>' : '') + '</div></div>' +
          iletisimHtml(firma) +
        '</div>'
      : '';

    govde.innerHTML =
      ust +
      '<dl class="ozet-satir">' +
        '<div><dt>Toplam stok</dt><dd>' + sayi(toplam) + ' adet</dd></div>' +
        '<div><dt>Kritik seviye</dt><dd>' + sayi(bilgi.kritik_stok ?? ilk.kritik_stok ?? 0) + ' adet</dd></div>' +
        (bilgi.fiyat != null
          ? '<div><dt>Birim fiyat</dt><dd>' + fiyatYaz(bilgi.fiyat) + '</dd></div>'
          : '<div><dt>Giriş / çıkış</dt><dd>+' + sayi(giris) + ' / −' + sayi(cikis) + '</dd></div>') +
      '</dl>' +
      eylem +
      '<h3 class="ara-baslik">Depolardaki stok</h3>' +
      '<div class="depo-kartlari">' + (kartlar || bosHtml('Stok kaydı yok', 'Bu ürün hiçbir depoda kayıtlı değil.')) + '</div>' +
      tedarikciKutusu +
      '<h3 class="ara-baslik">Hareket geçmişi <span class="ara-not">' + sayi(giris) + ' adet giriş, ' + sayi(cikis) + ' adet çıkış</span></h3>' + liste;

    document.getElementById('panel-hareket').addEventListener('click', function () {
      hareketFormunuAc({ urunAdi: urunAdi });
    });
    const duzenle = document.getElementById('panel-duzenle');
    if (duzenle) duzenle.addEventListener('click', function () { urunFormunuAc(KATALOG[urunAdi]); });
  } catch (hata) {
    hataGoster(govde, hata, function () { urunPaneliniAc(urunAdi); });
  }
}

function paneliKapat() {
  document.getElementById('cekmece').classList.remove('acik');
  document.getElementById('perde').classList.remove('acik');
  document.body.classList.remove('kilitli');
  if (panelOncekiOdak && document.contains(panelOncekiOdak)) panelOncekiOdak.focus();
}

// =====================================================================
// Formlar (SCRUM-36, SCRUM-38, SCRUM-39) ve giriş
// Okuma yine View'lardan; kayıtlar tablolara gider. Yetkiyi veritabanındaki RLS kuralları verir:
//   stok_hareketi INSERT -> yönetici her depoya, görevli sadece kendi deposuna (rolum(), depom())
//   urunler INSERT/UPDATE/DELETE -> sadece yönetici
// =====================================================================

// ---------- Oturum ----------
const OTURUM = { kullanici: null, ben: null };   // ben: v_ben satırı (ad_soyad, rol, depo_adi)
let oturumSozu = null;
const ROL_ADI = { yonetici: 'Yönetici', gorevli: 'Depo görevlisi' };

function oturumuGetir(yeniden) {
  if (!oturumSozu || yeniden) {
    oturumSozu = (async function () {
      const o = { kullanici: null, ben: null };
      if (db.auth) {
        try {
          const { data } = await db.auth.getSession();
          o.kullanici = data && data.session ? data.session.user : null;
          if (o.kullanici) {
            // v_ben henüz yoksa hata gelir; o zaman sadece e-posta gösterilir
            const sonuc = await db.from('v_ben').select('*').maybeSingle();
            if (!sonuc.error) o.ben = sonuc.data || null;
          }
        } catch (e) { /* oturum okunamazsa giriş yapılmamış sayılır */ }
      }
      OTURUM.kullanici = o.kullanici;
      OTURUM.ben = o.ben;
      hesapAlaniniCiz();
      return OTURUM;
    })();
  }
  return oturumSozu;
}

// Ürün düğmeleri: rol biliniyorsa sadece yöneticiye görünür.
// Rol bilinmiyorsa (giriş yok ya da v_ben henüz yok) düğmeler görünür; son kararı RLS verir.
function urunYetkisiVar() {
  return !(OTURUM.ben && OTURUM.ben.rol && OTURUM.ben.rol !== 'yonetici');
}

// Giriş yapan görevli mi? (rol v_ben'den gelir)
function gorevliMi() {
  return !!(OTURUM.ben && OTURUM.ben.rol === 'gorevli');
}

// Yan menünün altındaki hesap kutusu; menü de role göre güncellenir
function hesapAlaniniCiz() {
  document.querySelectorAll('#ana-menu [data-rol]').forEach(function (a) {
    a.hidden = !(OTURUM.ben && OTURUM.ben.rol === a.dataset.rol) && a.getAttribute('aria-current') !== 'page';
  });
  const yer = document.getElementById('hesap');
  if (!yer) return;
  const k = OTURUM.kullanici;
  if (!k) {
    yer.innerHTML = '<button class="tema-dugme" type="button">' + ikon('kilit') + '<span>Giriş yap</span></button>';
    yer.querySelector('button').addEventListener('click', function () { girisIste(); });
    return;
  }
  const b = OTURUM.ben || {};
  const ad = b.ad_soyad || k.email || 'Kullanıcı';
  const alt = [ROL_ADI[b.rol] || '', b.depo_adi || ''].filter(Boolean).join(', ') || 'Giriş yapıldı';
  yer.innerHTML =
    '<div class="hesap-kart"><span class="hesap-harf" aria-hidden="true">' + kacir(ad.charAt(0).toLocaleUpperCase('tr')) + '</span>' +
      '<div><strong>' + kacir(ad) + '</strong><span>' + kacir(alt) + '</span></div></div>' +
    '<button class="tema-dugme" type="button">' + ikon('oturum') + '<span>Çıkış yap</span></button>';
  yer.querySelector('button').addEventListener('click', cikisYap);
}

async function cikisYap() {
  if (db.auth) { try { await db.auth.signOut(); } catch (e) { /* yine de çıkış sayılır */ } }
  if (GIRIS_ZORUNLU) { location.reload(); return; }
  await oturumuGetir(true);
  bildir('Çıkış yapıldı');
  veriDegisti();
}

// Giriş penceresi. Giriş yapılırsa true, vazgeçilirse false döner.
function girisIste(neden) {
  return new Promise(function (coz) {
    if (!db.auth) { bildir('Supabase kütüphanesi yüklenemedi, giriş yapılamıyor.', 'hata'); coz(false); return; }
    const d = pencereAc({
      ust: 'Akıllı Depo hesabı',
      baslik: 'Giriş yap',
      sinif: 'dar',
      govde:
        '<form class="form" novalidate>' +
          (neden ? '<p class="form-aciklama">' + kacir(neden) + '</p>' : '') +
          alan({ ad: 'eposta', etiket: 'E-posta', tur: 'email', zorunlu: true, ek: ' autocomplete="username" inputmode="email"' }) +
          alan({ ad: 'sifre', etiket: 'Şifre', tur: 'password', zorunlu: true, ek: ' autocomplete="current-password"' }) +
          formAlti('Giriş yap') +
        '</form>',
      kapaninca: function () { coz(!!OTURUM.kullanici); },
    });
    const form = d.querySelector('form');
    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      if (!(await girisFormunuGonder(form))) return;
      bildir('Giriş yapıldı: ' + ((OTURUM.ben && OTURUM.ben.ad_soyad) || form.elements.eposta.value.trim()));
      d.close();
      veriDegisti();
    });
  });
}

// Giriş penceresi ve giriş ekranı aynı kontrolleri kullanır. Başarılıysa true döner.
async function girisFormunuGonder(form) {
  hatalariTemizle(form);
  const eposta = form.elements.eposta.value.trim();
  const sifre = form.elements.sifre.value;
  let gecerli = true;
  if (!/^\S+@\S+\.\S+$/.test(eposta)) gecerli = alanHatasi(form, 'eposta', 'Geçerli bir e-posta adresi yaz.');
  if (!sifre) gecerli = alanHatasi(form, 'sifre', 'Şifreni yaz.');
  if (!gecerli) { ilkHataliyaOdaklan(form); return false; }

  gonderiliyor(form, true, 'Giriş yapılıyor');
  let sonuc;
  try { sonuc = await db.auth.signInWithPassword({ email: eposta, password: sifre }); }
  catch (hata) { sonuc = { error: hata }; }
  if (sonuc.error) {
    gonderiliyor(form, false);
    const m = String(sonuc.error.message || '');
    formHatasi(form, /invalid login/i.test(m) ? 'E-posta ya da şifre yanlış.'
      : /not confirmed/i.test(m) ? 'Bu hesap henüz onaylanmamış. Supabase Authentication\'da hesabın onaylanması gerekiyor.'
      : /rate limit|too many/i.test(m) ? 'Çok fazla deneme yapıldı. Birkaç dakika bekleyip tekrar dene.'
      : hataMetni(sonuc.error));
    return false;
  }
  await oturumuGetir(true);
  return true;
}

// ---------- Giriş ekranı ----------
// GIRIS_ZORUNLU açıkken girişsiz ziyaretçi sayfa yerine bunu görür.
function girisKapisi() {
  if (!GIRIS_ZORUNLU || !db.auth) return;
  const kok = document.documentElement;
  kok.classList.add('giris-bekleniyor');
  db.auth.getSession().then(function (r) {
    if (r && r.data && r.data.session) kok.classList.remove('giris-bekleniyor');
    else girisEkraniGoster();
  }, function () { girisEkraniGoster(); });
}

function girisEkraniGoster() {
  if (document.getElementById('giris-ekrani')) return;
  const kok = document.documentElement;
  kok.classList.add('giris-bekleniyor');
  const sayfa = SAYFALAR.find(s => s.adres === (location.pathname.split('/').pop() || 'index.html'));
  const ekran = document.createElement('div');
  ekran.className = 'giris-ekrani';
  ekran.id = 'giris-ekrani';
  // Raf çizimi: logodaki kutular gibi, farklı boy ve renkte kutular
  const kutular = [
    [2, 'sari'], [3, 'acik'], [1, 'mavi'], [2, 'beyaz'],
    [1, 'beyaz'], [2, 'mavi'], [3, 'sari'], [1, 'acik'],
    [3, 'mavi'], [1, 'sari'], [2, 'acik'], [2, 'beyaz'],
  ].map(k => '<i class="k' + k[0] + ' ' + k[1] + '"></i>');
  const raf = [0, 4, 8].map(i => '<div class="ge-raf-kat">' + kutular.slice(i, i + 4).join('') + '</div>').join('');
  ekran.innerHTML =
    '<section class="ge-sol" aria-hidden="true">' +
      '<span class="marka">' + LOGO + '<span>Akıllı Depo</span></span>' +
      '<div class="ge-raf">' + raf + '</div>' +
      '<p class="ge-slogan">İki depo, tek ekran.<br>Stok, sipariş ve tedarikçiler bir arada.</p>' +
    '</section>' +
    '<main class="ge-sag">' +
      '<form class="form ge-form" novalidate>' +
        '<h1>Giriş yap</h1>' +
        '<p class="form-aciklama">' + (sayfa && sayfa.adres !== 'index.html' ? kacir(sayfa.ad) + ' sayfasını görmek için' : 'Devam etmek için') +
          ' yönetici ya da depo görevlisi hesabınla giriş yap.</p>' +
        alan({ ad: 'eposta', etiket: 'E-posta', tur: 'email', zorunlu: true, ek: ' autocomplete="username" inputmode="email" autofocus' }) +
        alan({ ad: 'sifre', etiket: 'Şifre', tur: 'password', zorunlu: true, ek: ' autocomplete="current-password"' }) +
        '<p class="form-hata" role="alert" hidden></p>' +
        '<button class="dugme birincil ge-gonder" type="submit">' + ikon('kilit') + '<span>Giriş yap</span></button>' +
        '<p class="ge-not">Hesaplar Supabase Authentication\'da açılır. Yönetici iki depoyu da yönetir; depo görevlisi sadece kendi deposuyla çalışır.</p>' +
      '</form>' +
    '</main>';
  document.body.appendChild(ekran);
  const form = ekran.querySelector('form');
  form.addEventListener('input', function (e) {
    const g = e.target.closest('input');
    if (g) { g.removeAttribute('aria-invalid'); const h = form.querySelector('#' + g.id + '-hata'); if (h) h.textContent = ''; }
  });
  form.addEventListener('submit', async function (e) {
    e.preventDefault();
    if (await girisFormunuGonder(form)) location.reload();
  });
  const ilk = form.querySelector('#f-eposta');
  if (ilk) ilk.focus();
}

// Kayıt yapmadan önce giriş kontrolü
async function girisGerekli(neden) {
  await oturumuGetir();
  return OTURUM.kullanici ? true : girisIste(neden);
}

// ---------- Pencere (ortada açılan form penceresi) ----------
function pencereAc(s) {
  const eski = document.getElementById('pencere');
  if (eski) { eski.removeAttribute('id'); if (eski.open) eski.close(); }

  const d = document.createElement('dialog');
  d.id = 'pencere';
  d.className = 'pencere' + (s.sinif ? ' ' + s.sinif : '');
  d.setAttribute('aria-labelledby', 'pencere-baslik');
  d.innerHTML =
    '<div class="pencere-bas">' +
      '<div><p class="cekmece-ust">' + kacir(s.ust || '') + '</p><h2 id="pencere-baslik">' + kacir(s.baslik) + '</h2></div>' +
      '<button class="kapat" type="button" data-kapat aria-label="Pencereyi kapat">' + ikon('kapat') + '</button>' +
    '</div>' +
    '<div class="pencere-govde">' + s.govde + '</div>';
  document.body.appendChild(d);

  // Arka plana ya da Vazgeç / X düğmesine tıklanınca kapanır, Esc de kapatır
  d.addEventListener('click', function (e) {
    if (e.target === d || e.target.closest('[data-kapat]')) d.close();
  });
  d.addEventListener('close', function () {
    d.remove();
    if (!document.getElementById('cekmece').classList.contains('acik') && !document.querySelector('dialog[open]')) {
      document.body.classList.remove('kilitli');
    }
    if (s.kapaninca) s.kapaninca();
  });

  // Hatalı alan düzeltilmeye başlanınca hata yazısı kalkar
  d.addEventListener('input', function (e) {
    const g = e.target;
    if (g.getAttribute && g.getAttribute('aria-invalid') === 'true') {
      g.removeAttribute('aria-invalid');
      const yer = d.querySelector('#' + g.id + '-hata');
      if (yer) yer.textContent = '';
    }
  });

  document.body.classList.add('kilitli');
  d.showModal();
  ilkAlanaOdaklan(d);
  return d;
}

function ilkAlanaOdaklan(d) {
  const ilk = d.querySelector('.pencere-govde input:not([type=radio]):not(:disabled), .pencere-govde select, .pencere-govde textarea, .pencere-govde input[type=radio]:checked');
  (ilk || d.querySelector('.kapat')).focus();
}

// ---------- Form parçaları ----------
// a: { ad, etiket, tur, zorunlu, deger, not, ek, secenekler, genis }
function alan(a) {
  const id = 'f-' + a.ad;
  const aciklayan = [a.not ? id + '-not' : '', id + '-hata'].filter(Boolean).join(' ');
  const ortak = ' id="' + id + '" name="' + a.ad + '"' + (a.zorunlu ? ' required' : '') + ' aria-describedby="' + aciklayan + '"' + (a.ek || '');
  let girdi;
  if (a.secenekler != null) {
    girdi = '<span class="secim-kutu"><select' + ortak + '>' + a.secenekler + '</select>' + ikon('asagi') + '</span>';
  } else if (a.tur === 'textarea') {
    girdi = '<textarea' + ortak + ' rows="3">' + kacir(a.deger ?? '') + '</textarea>';
  } else {
    girdi = '<input class="girdi" type="' + (a.tur || 'text') + '"' + ortak + ' value="' + kacir(a.deger ?? '') + '">';
  }
  return '<div class="alan' + (a.genis ? ' genis' : '') + '">' +
    '<label for="' + id + '">' + kacir(a.etiket) + (a.zorunlu ? '' : ' <span class="istege-bagli">isteğe bağlı</span>') + '</label>' +
    girdi +
    (a.not ? '<p class="alan-not" id="' + id + '-not">' + kacir(a.not) + '</p>' : '') +
    '<p class="alan-hata" id="' + id + '-hata"></p>' +
  '</div>';
}

function formAlti(gonderYazi, sinif) {
  return '<p class="form-hata" role="alert" hidden></p>' +
    '<div class="pencere-alt">' +
      '<button type="button" class="dugme" data-kapat>Vazgeç</button>' +
      '<button type="submit" class="dugme ' + (sinif || 'birincil') + '" data-yazi="' + kacir(gonderYazi) + '">' + kacir(gonderYazi) + '</button>' +
    '</div>';
}

function alanHatasi(form, ad, mesaj) {
  const girdi = form.querySelector('#f-' + ad);
  const yer = form.querySelector('#f-' + ad + '-hata');
  if (girdi) girdi.setAttribute('aria-invalid', 'true');
  if (yer) yer.textContent = mesaj;
  return false;
}

function formHatasi(form, mesaj) {
  const yer = form.querySelector('.form-hata');
  yer.innerHTML = ikon('uyari') + '<span>' + kacir(mesaj) + '</span>';
  yer.hidden = false;
}

function hatalariTemizle(form) {
  form.querySelectorAll('[aria-invalid]').forEach(function (g) { g.removeAttribute('aria-invalid'); });
  form.querySelectorAll('.alan-hata').forEach(function (p) { p.textContent = ''; });
  const yer = form.querySelector('.form-hata');
  yer.hidden = true;
  yer.textContent = '';
}

function ilkHataliyaOdaklan(form) {
  const g = form.querySelector('[aria-invalid="true"]');
  if (g) g.focus();
}

function gonderiliyor(form, evet, yazi) {
  const b = form.querySelector('[type=submit]');
  b.disabled = evet;
  b.textContent = evet ? yazi + '…' : b.dataset.yazi;
}

// ---------- Bildirim (sağ altta kısa mesaj) ----------
function bildir(mesaj, tur) {
  let b = document.getElementById('bildirim');
  if (!b) {
    b = document.createElement('div');
    b.id = 'bildirim';
    b.className = 'bildirim';
    b.setAttribute('role', 'status');
    document.body.appendChild(b);
  }
  b.classList.toggle('hata', tur === 'hata');
  b.innerHTML = ikon(tur === 'hata' ? 'uyari' : 'tamam') + '<span>' + kacir(mesaj) + '</span>';
  b.classList.add('gorunur');
  clearTimeout(bildir.zaman);
  bildir.zaman = setTimeout(function () { b.classList.remove('gorunur'); }, 5000);
}

// ---------- Veritabanı hatalarını anlaşılır yazıya çevirme ----------
function hataMetni(hata, konu) {
  const m = String((hata && hata.message) || '');
  const k = hata && hata.code;
  if (/failed to fetch|load failed|networkerror/i.test(m)) return 'Supabase\'e ulaşılamadı. İnternet bağlantını kontrol edip tekrar dene.';
  if (k === '42501' || /row-level security/i.test(m)) {
    if (konu === 'siparis') return 'Bu depo için sipariş açma ya da değiştirme yetkin yok. Depo görevlisi sadece kendi deposunun siparişleriyle çalışır.';
    return konu === 'urun'
      ? 'Ürün eklemek, değiştirmek ve silmek için yönetici yetkisi gerekiyor.'
      : 'Bu depoya hareket kaydetme yetkin yok. Depo görevlisi sadece kendi deposuna kayıt yapabilir.';
  }
  if (/jwt/i.test(m)) return 'Oturumun süresi dolmuş. Çıkış yapıp yeniden giriş yap.';
  if (/yetersiz/i.test(m)) return 'Depoda yeterli stok yok. (' + m + ')';
  if (/stokta yok/i.test(m)) return 'Bu ürün seçilen depoda hiç stokta yok, çıkış yapılamaz.';
  if (/değiştirilemez|siparişte ürün yok/i.test(m)) return m;   // sipariş trigger'ının kendi mesajları
  if (k === '23503') return 'Bu ürünün depoda stok ya da hareket kaydı var, bu yüzden silinemez.';
  if (k === '23505') return /barkod/i.test(m) ? 'Bu barkod başka bir üründe kayıtlı.' : 'Bu bilgi başka bir kayıtta zaten var.';
  if (k === '23514') return 'Girilen bilgi veritabanı kuralına uymuyor (' + (kuralAdi(m) || 'CHECK') + ').';
  return m || 'Bilinmeyen bir hata oluştu.';
}

function kuralAdi(mesaj) {
  const m = /constraint "([^"]+)"/.exec(String(mesaj || ''));
  return m ? m[1] : '';
}

// =====================================================================
// SCRUM-36: Stok giriş / çıkış formu  ->  stok_hareketi tablosuna INSERT
// Depolar v_depo_listesi'nden gelir (yönetici hepsini, görevli kendi deposunu görür).
// Stok miktarını Ege'nin trigger'ı (stok_hareketi_uygula) günceller; yetersiz stokta hata verir.
// =====================================================================
async function hareketFormunuAc(on) {
  on = on || {};
  if (!(await girisGerekli('Stok hareketi kaydetmek için giriş yapmalısın.'))) return;

  const d = pencereAc({ ust: 'Stok hareketi', baslik: 'Giriş / çıkış kaydet', govde: yukleniyorHtml(5) });
  const govde = d.querySelector('.pencere-govde');

  let depolar, katalog, stoklar;
  try {
    const s = await Promise.all([
      getir(db.from('v_depo_listesi').select('*').order('depo_adi')),
      katalogGetir(),
      getir(db.from('v_depo_stok').select('depo_adi, urun_adi, miktar, kritik_stok')),
    ]);
    depolar = s[0]; katalog = s[1]; stoklar = s[2];
  } catch (hata) {
    if (d.open) hataGoster(govde, hata, function () { d.close(); hareketFormunuAc(on); });
    return;
  }
  if (!d.open) return;
  if (!katalog || !katalog.length) {
    govde.innerHTML = bosHtml('Ürün listesi okunamadı', 'v_urun_katalog View\'ından ürün gelmedi. Biraz sonra tekrar dene.');
    return;
  }
  if (!depolar.length) {
    govde.innerHTML = bosHtml('Kayıt yapabileceğin depo yok', 'Hesabına bağlı bir depo bulunamadı. Yöneticinin kullanıcılar tablosunda sana bir depo ataması gerekiyor.');
    return;
  }

  // Ürünler kategoriye göre gruplu
  const gruplar = {};
  katalog.forEach(function (u) { (gruplar[u.kategori || 'Diğer'] = gruplar[u.kategori || 'Diğer'] || []).push(u); });
  const urunSecenekleri = '<option value="">Ürün seç</option>' +
    Object.keys(gruplar).sort((a, b) => a.localeCompare(b, 'tr')).map(function (k) {
      return '<optgroup label="' + kacir(k) + '">' +
        gruplar[k].sort((a, b) => markaliAd(a.urun_adi).localeCompare(markaliAd(b.urun_adi), 'tr')).map(u =>
          '<option value="' + u.urun_id + '"' + (u.urun_adi === on.urunAdi ? ' selected' : '') + '>' + kacir(markaliAd(u.urun_adi)) + '</option>'
        ).join('') + '</optgroup>';
    }).join('');
  const depoSecenekleri = (depolar.length > 1 ? '<option value="">Depo seç</option>' : '') +
    depolar.map(x => '<option value="' + x.depo_id + '"' + (x.depo_adi === on.depoAdi ? ' selected' : '') + '>' +
      kacir(x.depo_adi) + (x.sehir ? ', ' + kacir(x.sehir) : '') + '</option>').join('');
  const cikisSecili = on.tip === 'çıkış';

  // Depo görevlisi sadece kendi deposuna yazabilir (RLS: rolum() = 'yonetici' OR depo_id = depom()).
  // Başka deponun ürününden form açılırsa neden o depoyu seçemediği baştan söylenir.
  const gorevliDeposu = gorevliMi() && depolar.length === 1 ? depolar[0].depo_adi : '';
  const baskaDepo = gorevliDeposu && on.depoAdi && on.depoAdi !== gorevliDeposu ? on.depoAdi : '';
  const depoUyarisi = baskaDepo
    ? '<p class="uyari-kutu">' + ikon('uyari') + '<span><b>' + kacir(baskaDepo) + '</b> için kayıt yapamazsın. ' +
      'Bu hesap <b>' + kacir(gorevliDeposu) + '</b> görevlisi, sadece kendi deposuna giriş / çıkış yazabilir. ' +
      kacir(baskaDepo) + ' için yönetici ya da o deponun görevlisi hesabıyla giriş yap.</span></p>'
    : '';

  govde.innerHTML =
    '<form class="form" novalidate>' + depoUyarisi +
      '<fieldset class="tur-secim"><legend>Hareket türü</legend>' +
        '<label class="tur giris"><input type="radio" name="tip" value="giriş"' + (cikisSecili ? '' : ' checked') + '>' +
          '<span class="yon giris">' + ikon('giris') + '</span><span class="tur-yazi"><strong>Giriş</strong><small>Depoya ürün geldi</small></span></label>' +
        '<label class="tur cikis"><input type="radio" name="tip" value="çıkış"' + (cikisSecili ? ' checked' : '') + '>' +
          '<span class="yon cikis">' + ikon('cikis') + '</span><span class="tur-yazi"><strong>Çıkış</strong><small>Depodan ürün çıktı</small></span></label>' +
      '</fieldset>' +
      '<div class="form-izgara">' +
        alan({ ad: 'urun_id', etiket: 'Ürün', zorunlu: true, secenekler: urunSecenekleri, genis: true }) +
        alan({ ad: 'depo_id', etiket: 'Depo', zorunlu: true, secenekler: depoSecenekleri,
          not: gorevliDeposu ? 'Depo görevlisi hesabı sadece kendi deposuna kayıt yapabilir.' : '' }) +
        alan({ ad: 'miktar', etiket: 'Miktar (adet)', tur: 'number', zorunlu: true, ek: ' min="1" step="1" inputmode="numeric" placeholder="Örn. 10"' }) +
      '</div>' +
      '<div class="onizleme" aria-live="polite"></div>' +
      formAlti('Hareketi kaydet') +
    '</form>';

  const form = govde.querySelector('form');
  const el = form.elements;
  const secilenUrun = () => katalog.find(u => String(u.urun_id) === el.urun_id.value);
  const secilenDepo = () => depolar.find(x => String(x.depo_id) === el.depo_id.value);
  const stokSatiri = (u, x) => u && x ? stoklar.find(s => s.urun_adi === u.urun_adi && s.depo_adi === x.depo_adi) : null;

  // Kaydetmeden önce depodaki stoğun nasıl değişeceğini gösterir
  function onizle() {
    const kutu = form.querySelector('.onizleme');
    const u = secilenUrun(), x = secilenDepo();
    const tip = el.tip.value;
    const adet = parseInt(el.miktar.value, 10) > 0 ? parseInt(el.miktar.value, 10) : 0;
    kutu.className = 'onizleme';
    if (!u || !x) { kutu.innerHTML = '<p class="onizleme-not">Ürünü ve depoyu seçince depodaki stok burada görünür.</p>'; return; }
    const s = stokSatiri(u, x);
    if (!s) {
      kutu.innerHTML = '<p class="onizleme-not">' + kacir(x.depo_adi) + '\'da bu ürünün stok kaydı görünmüyor.' +
        (tip === 'giriş' ? ' Girişle birlikte kayıt açılır.' : ' Çıkış için depoda stok olmalı.') + '</p>';
      return;
    }
    const sonra = tip === 'giriş' ? s.miktar + adet : s.miktar - adet;
    if (sonra < 0) {
      kutu.className = 'onizleme sorun';
      kutu.innerHTML = '<p class="onizleme-not">' + ikon('uyari') + '<span>' + kacir(x.depo_adi) + '\'da sadece <b>' + sayi(s.miktar) + ' adet</b> var. ' +
        sayi(adet) + ' adet çıkış yapılamaz.</span></p>';
      return;
    }
    const durum = sonra === 0 ? 'Tükendi' : (sonra < s.kritik_stok ? 'Az kaldı' : 'Yeterli');
    kutu.innerHTML =
      '<div class="onizleme-sayilar">' +
        '<div><span>Şu an</span><strong>' + sayi(s.miktar) + '</strong></div>' +
        '<span class="onizleme-ok ' + (tip === 'giriş' ? 'giris' : 'cikis') + '">' + (tip === 'giriş' ? '+' : '−') + sayi(adet) + '</span>' +
        '<div><span>Kayıttan sonra</span><strong>' + sayi(sonra) + '</strong></div>' +
        durumRozeti(durum) +
      '</div>' +
      '<p class="onizleme-not">' + kacir(x.depo_adi) + ', kritik seviye ' + sayi(s.kritik_stok) + ' adet</p>';
  }
  form.addEventListener('input', onizle);
  form.addEventListener('change', onizle);
  onizle();
  ilkAlanaOdaklan(d);

  form.addEventListener('submit', async function (e) {
    e.preventDefault();
    hatalariTemizle(form);
    const u = secilenUrun(), x = secilenDepo();
    const tip = el.tip.value;
    const miktar = Number(el.miktar.value);
    let gecerli = true;
    if (!u) gecerli = alanHatasi(form, 'urun_id', 'Bir ürün seç.');
    if (!x) gecerli = alanHatasi(form, 'depo_id', 'Bir depo seç.');
    if (!Number.isInteger(miktar) || miktar < 1) gecerli = alanHatasi(form, 'miktar', 'Miktar 1 ya da daha büyük bir tam sayı olmalı.');
    else if (tip === 'çıkış') {
      const s = stokSatiri(u, x);
      if (s && miktar > s.miktar) gecerli = alanHatasi(form, 'miktar', 'Depoda ' + sayi(s.miktar) + ' adet var, daha fazla çıkış yapılamaz.');
    }
    if (!gecerli) { ilkHataliyaOdaklan(form); return; }

    gonderiliyor(form, true, 'Kaydediliyor');
    let sonuc;
    try {
      sonuc = await db.from('stok_hareketi').insert({ urun_id: u.urun_id, depo_id: x.depo_id, hareket_tipi: tip, miktar: miktar });
    } catch (hata) { sonuc = { error: hata }; }
    if (sonuc.error) {
      gonderiliyor(form, false);
      formHatasi(form, hataMetni(sonuc.error, 'hareket'));
      return;
    }

    d.close();
    kayitYapildi((tip === 'giriş' ? 'Giriş' : 'Çıkış') + ' kaydedildi: ' + sayi(miktar) + ' adet ' + markaliAd(u.urun_adi) + ', ' + x.depo_adi, 'hareket');
    const c = document.getElementById('cekmece');
    if (c.classList.contains('acik') && c.dataset.acikUrun) urunPaneliniAc(c.dataset.acikUrun);
  });
}

// =====================================================================
// SCRUM-38 ve SCRUM-39: Ürün ekleme, düzenleme, silme  ->  urunler tablosu
// u verilirse (v_urun_katalog satırı) form düzenleme için açılır.
// =====================================================================
const URUN_KURALLARI = {   // veritabanı kuralı -> formdaki alan ve mesaj
  urunler_urun_adi_bos_check: ['urun_adi', 'Ürün adı boş olamaz.'],
  urunler_kategori_check: ['kategori', 'Listeden bir kategori seç.'],
  urunler_fiyat_check: ['fiyat', 'Fiyat 0 ya da daha büyük olmalı.'],
  urunler_kritik_stok_check: ['kritik_stok', 'Kritik stok 0 ya da daha büyük olmalı.'],
  urunler_barkod_check: ['barkod', 'Barkod 8–13 haneli olmalı ve sadece rakam içermeli.'],
  barkod_uk: ['barkod', 'Bu barkod başka bir üründe kayıtlı.'],
};

async function urunFormunuAc(u) {
  if (!(await girisGerekli(u ? 'Ürünü düzenlemek için giriş yapmalısın.' : 'Ürün eklemek için giriş yapmalısın.'))) return;

  const d = pencereAc({
    ust: u ? 'Ürünü düzenle' : 'Yeni ürün',
    baslik: u ? markaliAd(u.urun_adi) : 'Ürün ekle',
    sinif: 'genis',
    govde: yukleniyorHtml(6),
  });
  const govde = d.querySelector('.pencere-govde');

  const firmalar = await tedarikcileriGetir();
  await katalogGetir();
  if (!d.open) return;
  if (!firmalar || !firmalar.length) {
    govde.innerHTML = bosHtml('Tedarikçi listesi okunamadı', 'v_tedarikci_ozet View\'ından firma gelmedi. Biraz sonra tekrar dene.');
    return;
  }

  const v = u || {};
  const fiyatMetni = v.fiyat == null ? '' : Number.isInteger(Number(v.fiyat)) ? String(Number(v.fiyat)) : Number(v.fiyat).toFixed(2).replace('.', ',');
  const kategoriSecenekleri = '<option value="">Kategori seç</option>' +
    KATEGORILER.map(k => '<option' + (k === v.kategori ? ' selected' : '') + '>' + kacir(k) + '</option>').join('');
  const firmaSecenekleri = '<option value="">Tedarikçi seç</option>' +
    firmalar.slice().sort((a, b) => a.firma_adi.localeCompare(b.firma_adi, 'tr')).map(f =>
      '<option value="' + f.tedarikci_id + '"' + (String(f.tedarikci_id) === String(v.tedarikci_id) ? ' selected' : '') + '>' +
      kacir(f.firma_adi) + (f.sehir ? ', ' + kacir(f.sehir) : '') + '</option>').join('');

  govde.innerHTML =
    '<form class="form" novalidate>' +
      '<div class="form-izgara">' +
        alan({ ad: 'urun_adi', etiket: 'Ürün adı', zorunlu: true, deger: v.urun_adi, genis: true, ek: ' maxlength="150" autocomplete="off" placeholder="Örn. SSD 1TB"' }) +
        alan({ ad: 'urun_marka', etiket: 'Marka', deger: v.urun_marka, ek: ' autocomplete="off" placeholder="Örn. Samsung"' }) +
        alan({ ad: 'kategori', etiket: 'Kategori', zorunlu: true, secenekler: kategoriSecenekleri }) +
        alan({ ad: 'tedarikci_id', etiket: 'Tedarikçi', zorunlu: true, secenekler: firmaSecenekleri, genis: true }) +
        alan({ ad: 'fiyat', etiket: 'Birim fiyat (TL)', zorunlu: true, deger: fiyatMetni, ek: ' inputmode="decimal" autocomplete="off" placeholder="Örn. 3200 ya da 749,90"' }) +
        alan({ ad: 'kritik_stok', etiket: 'Kritik stok (adet)', zorunlu: true, tur: 'number', deger: v.kritik_stok, ek: ' min="0" step="1" inputmode="numeric"', not: 'Stok bu sayının altına inince ürün "Az kaldı" olur.' }) +
        alan({ ad: 'barkod', etiket: 'Barkod', deger: v.barkod, genis: true, ek: ' inputmode="numeric" maxlength="13" autocomplete="off"', not: '8–13 haneli, sadece rakam (EAN-8 / EAN-13).' }) +
        alan({ ad: 'aciklama', etiket: 'Açıklama', tur: 'textarea', deger: v.aciklama, genis: true }) +
      '</div>' +
      formAlti(u ? 'Değişiklikleri kaydet' : 'Ürünü ekle') +
    '</form>';

  const form = govde.querySelector('form');
  const el = form.elements;
  ilkAlanaOdaklan(d);

  form.addEventListener('submit', async function (e) {
    e.preventDefault();
    hatalariTemizle(form);
    const ad = el.urun_adi.value.trim().replace(/\s+/g, ' ');
    // Türkçe yazım: 2.499,90 -> 2499.90 (virgül varsa noktalar binlik ayırıcıdır)
    let fiyatYazi = el.fiyat.value.trim().replace(/\s/g, '').replace(/₺|tl$/i, '');
    if (fiyatYazi.includes(',')) fiyatYazi = fiyatYazi.replace(/\./g, '').replace(',', '.');
    const kritikYazi = el.kritik_stok.value.trim();
    const barkod = el.barkod.value.trim();
    let gecerli = true;

    if (!ad) gecerli = alanHatasi(form, 'urun_adi', 'Ürün adını yaz.');
    else if (Object.values(KATALOG).some(x => x.urun_adi.toLocaleLowerCase('tr') === ad.toLocaleLowerCase('tr') && (!u || x.urun_id !== u.urun_id))) {
      gecerli = alanHatasi(form, 'urun_adi', 'Bu adla bir ürün zaten var.');
    }
    if (!KATEGORILER.includes(el.kategori.value)) gecerli = alanHatasi(form, 'kategori', 'Listeden bir kategori seç.');
    if (!el.tedarikci_id.value) gecerli = alanHatasi(form, 'tedarikci_id', 'Ürünü kimden aldığımızı seç.');
    if (!/^\d+(\.\d{1,2})?$/.test(fiyatYazi)) gecerli = alanHatasi(form, 'fiyat', 'Fiyatı rakamla yaz, kuruş için en fazla 2 hane (örn. 749,90).');
    if (!/^\d+$/.test(kritikYazi)) gecerli = alanHatasi(form, 'kritik_stok', 'Kritik stok 0 ya da daha büyük bir tam sayı olmalı.');
    if (barkod && !/^\d{8,13}$/.test(barkod)) gecerli = alanHatasi(form, 'barkod', 'Barkod 8–13 haneli olmalı ve sadece rakam içermeli.');
    else if (barkod) {
      const ayni = Object.values(KATALOG).find(x => x.barkod === barkod && (!u || x.urun_id !== u.urun_id));
      if (ayni) gecerli = alanHatasi(form, 'barkod', 'Bu barkod "' + markaliAd(ayni.urun_adi) + '" ürününde kayıtlı.');
    }
    if (!gecerli) { ilkHataliyaOdaklan(form); return; }

    const veri = {
      urun_adi: ad,
      urun_marka: el.urun_marka.value.trim() || null,
      kategori: el.kategori.value,
      tedarikci_id: Number(el.tedarikci_id.value),
      fiyat: Number(fiyatYazi),
      kritik_stok: Number(kritikYazi),
      barkod: barkod || null,
      aciklama: el.aciklama.value.trim() || null,
    };

    gonderiliyor(form, true, 'Kaydediliyor');
    let sonuc;
    try {
      sonuc = u
        ? await db.from('urunler').update(veri).eq('id', u.urun_id).select('id')
        : await db.from('urunler').insert(veri).select('id');
    } catch (hata) { sonuc = { error: hata }; }

    if (sonuc.error) {
      gonderiliyor(form, false);
      const kural = URUN_KURALLARI[kuralAdi(sonuc.error.message)];
      if (kural) { alanHatasi(form, kural[0], kural[1]); ilkHataliyaOdaklan(form); }
      else formHatasi(form, hataMetni(sonuc.error, 'urun'));
      return;
    }
    // RLS izin vermezse UPDATE hata vermez ama hiçbir satırı değiştirmez
    if (!sonuc.data || !sonuc.data.length) {
      gonderiliyor(form, false);
      formHatasi(form, hataMetni({ code: '42501' }, 'urun'));
      return;
    }

    d.close();
    kayitYapildi(u ? 'Ürün güncellendi: ' + (veri.urun_marka ? veri.urun_marka + ' ' : '') + ad : 'Ürün eklendi: ' + (veri.urun_marka ? veri.urun_marka + ' ' : '') + ad, 'urun');
    const c = document.getElementById('cekmece');
    if (c.classList.contains('acik') && c.dataset.acikUrun) urunPaneliniAc(u && c.dataset.acikUrun === u.urun_adi ? ad : c.dataset.acikUrun);
  });
}

// SCRUM-39: Silmeden önce sorar. Stoğu olan ürünü veritabanı silmez (stok tablosundaki FOREIGN KEY).
async function urunSilmeyiSor(u) {
  if ((u.toplam_stok || 0) > 0) {
    pencereAc({
      ust: 'Ürün silinemez',
      baslik: markaliAd(u.urun_adi),
      sinif: 'dar',
      govde:
        '<p class="uyari-kutu">' + ikon('uyari') + '<span>Bu ürünün depolarda <b>' + sayi(u.toplam_stok) + ' adet</b> stoğu var. ' +
        'Stoğu ya da hareket kaydı olan ürünü veritabanı silmez, çünkü geçmiş kayıtlar bu ürüne bağlı.</span></p>' +
        '<div class="pencere-alt"><button type="button" class="dugme birincil" data-kapat>Anladım</button></div>',
    });
    return;
  }
  if (!(await girisGerekli('Ürün silmek için giriş yapmalısın.'))) return;

  const d = pencereAc({
    ust: 'Ürünü sil',
    baslik: markaliAd(u.urun_adi),
    sinif: 'dar',
    govde:
      '<form class="form" novalidate>' +
        '<p class="form-aciklama">Bu ürün listeden kalıcı olarak silinecek. Bu işlem geri alınamaz.</p>' +
        formAlti('Ürünü sil', 'tehlike') +
      '</form>',
  });
  const form = d.querySelector('form');
  form.querySelector('[type=submit]').focus();

  form.addEventListener('submit', async function (e) {
    e.preventDefault();
    hatalariTemizle(form);
    gonderiliyor(form, true, 'Siliniyor');
    let sonuc;
    try { sonuc = await db.from('urunler').delete().eq('id', u.urun_id).select('id'); }
    catch (hata) { sonuc = { error: hata }; }
    if (sonuc.error || !sonuc.data || !sonuc.data.length) {
      gonderiliyor(form, false);
      formHatasi(form, hataMetni(sonuc.error || { code: '42501' }, 'urun'));
      return;
    }
    d.close();
    const c = document.getElementById('cekmece');
    if (c.classList.contains('acik') && c.dataset.acikUrun === u.urun_adi) paneliKapat();
    kayitYapildi('Ürün silindi: ' + markaliAd(u.urun_adi), 'urun');
  });
}

// =====================================================================
// SCRUM-44: Sipariş formu  ->  siparis (1 satır) + siparis_detay (ürün satırları)
// Kritik ürün listesinden, yönetici panelindeki önerilerden ya da Siparişler sayfasından açılır.
// RLS: görevli sadece kendi deposuna, kullanici_id = giriş yapan kişi olmak zorunda (Ege, SCRUM-46).
// Sipariş "Beklemede" açılır; "Teslim Edildi" yapılınca Ege'nin trigger'ı depoya giriş hareketi ekler (SCRUM-45).
// =====================================================================

// Önerilen sipariş: stoğu kritik seviyenin iki katına çıkaracak kadar (en az 1)
function siparisOnerisi(miktar, kritik) {
  return Math.max(2 * kritik - miktar, kritik - miktar, 1);
}

// on: { tedarikciAdi, depoAdi, kalemler: [{ urunAdi, miktar }] }
async function siparisFormunuAc(on) {
  on = on || {};
  if (!(await girisGerekli('Sipariş açmak için giriş yapmalısın.'))) return;

  const d = pencereAc({ ust: 'Tedarikçiye sipariş', baslik: 'Sipariş aç', sinif: 'genis', govde: yukleniyorHtml(6) });
  const govde = d.querySelector('.pencere-govde');

  let depolar, katalog, firmalar;
  try {
    const s = await Promise.all([
      getir(db.from('v_depo_listesi').select('*').order('depo_adi')),
      katalogGetir(),
      tedarikcileriGetir(),
    ]);
    depolar = s[0]; katalog = s[1]; firmalar = s[2];
  } catch (hata) {
    if (d.open) hataGoster(govde, hata, function () { d.close(); siparisFormunuAc(on); });
    return;
  }
  if (!d.open) return;
  if (!katalog || !katalog.length || !firmalar || !firmalar.length) {
    govde.innerHTML = bosHtml('Ürün ya da tedarikçi listesi okunamadı', 'v_urun_katalog ve v_tedarikci_ozet View\'larından veri gelmedi. Biraz sonra tekrar dene.');
    return;
  }
  if (!depolar.length) {
    govde.innerHTML = bosHtml('Sipariş açabileceğin depo yok', 'Hesabına bağlı bir depo bulunamadı. Yöneticinin kullanıcılar tablosunda sana bir depo ataması gerekiyor.');
    return;
  }

  const firma = firmalar.find(f => f.firma_adi === on.tedarikciAdi);
  const firmaSecenekleri = (firma ? '' : '<option value="">Tedarikçi seç</option>') +
    firmalar.slice().sort((a, b) => a.firma_adi.localeCompare(b.firma_adi, 'tr')).map(f =>
      '<option value="' + f.tedarikci_id + '"' + (firma && f.tedarikci_id === firma.tedarikci_id ? ' selected' : '') + '>' +
      kacir(f.firma_adi) + (f.sehir ? ', ' + kacir(f.sehir) : '') + '</option>').join('');
  const depoSecenekleri = (depolar.length > 1 && !on.depoAdi ? '<option value="">Depo seç</option>' : '') +
    depolar.map(x => '<option value="' + x.depo_id + '"' + (x.depo_adi === on.depoAdi ? ' selected' : '') + '>' +
      kacir(x.depo_adi) + (x.sehir ? ', ' + kacir(x.sehir) : '') + '</option>').join('');

  govde.innerHTML =
    '<form class="form" novalidate>' +
      '<div class="form-izgara">' +
        alan({ ad: 'tedarikci_id', etiket: 'Tedarikçi', zorunlu: true, secenekler: firmaSecenekleri }) +
        alan({ ad: 'depo_id', etiket: 'Teslim edilecek depo', zorunlu: true, secenekler: depoSecenekleri }) +
      '</div>' +
      '<fieldset class="kalemler">' +
        '<legend>Ürünler</legend>' +
        '<div class="kalem-bas" aria-hidden="true"><span>Ürün</span><span>Miktar</span><span>Birim fiyat (TL)</span><span></span></div>' +
        '<div class="kalem-liste"></div>' +
        '<p class="alan-hata" id="f-kalemler-hata"></p>' +
        '<button type="button" class="dugme kucuk" id="kalem-ekle">' + ikon('arti') + '<span>Ürün ekle</span></button>' +
      '</fieldset>' +
      '<div class="siparis-toplam" aria-live="polite"></div>' +
      '<p class="form-aciklama alt-not">Sipariş "Beklemede" olarak açılır. Ürünler depoya gelince Siparişler sayfasında <b>Teslim alındı</b>\'ya basın; stok kendiliğinden artar.</p>' +
      formAlti('Siparişi aç') +
    '</form>';

  const form = govde.querySelector('form');
  const el = form.elements;
  const liste = form.querySelector('.kalem-liste');
  let sira = 0;

  // Seçili tedarikçinin ürünleri (ürünler tablosundaki tedarikci_id)
  function firmaUrunleri() {
    const id = Number(el.tedarikci_id.value);
    return katalog.filter(u => u.tedarikci_id === id)
      .sort((a, b) => markaliAd(a.urun_adi).localeCompare(markaliAd(b.urun_adi), 'tr'));
  }

  function urunSecenekleri(seciliId) {
    const urunler = firmaUrunleri();
    if (!urunler.length) return '<option value="">' + (el.tedarikci_id.value ? 'Bu firmanın ürünü yok' : 'Önce tedarikçi seç') + '</option>';
    return '<option value="">Ürün seç</option>' + urunler.map(u =>
      '<option value="' + u.urun_id + '"' + (u.urun_id === seciliId ? ' selected' : '') + '>' + kacir(markaliAd(u.urun_adi)) + '</option>').join('');
  }

  function kalemEkle(k) {
    k = k || {};
    sira++;
    const u = k.urunAdi ? KATALOG[k.urunAdi] : null;
    const fiyat = u && u.fiyat != null ? String(u.fiyat).replace('.', ',') : '';
    const satir = document.createElement('div');
    satir.className = 'kalem';
    satir.innerHTML =
      '<label class="gizli" for="k-urun-' + sira + '">Ürün</label>' +
      '<span class="secim-kutu"><select id="k-urun-' + sira + '" class="k-urun">' + urunSecenekleri(u ? u.urun_id : null) + '</select>' + ikon('asagi') + '</span>' +
      '<label class="gizli" for="k-miktar-' + sira + '">Miktar</label>' +
      '<input class="girdi k-miktar" id="k-miktar-' + sira + '" type="number" min="1" step="1" inputmode="numeric" value="' + (k.miktar || '') + '" placeholder="Adet">' +
      '<label class="gizli" for="k-fiyat-' + sira + '">Birim fiyat</label>' +
      '<input class="girdi k-fiyat" id="k-fiyat-' + sira + '" inputmode="decimal" autocomplete="off" value="' + kacir(fiyat) + '" placeholder="TL">' +
      '<button type="button" class="kapat k-sil" aria-label="Bu ürünü siparişten çıkar">' + ikon('kapat') + '</button>';
    liste.appendChild(satir);
    return satir;
  }

  const fiyatSayisi = yazi => {
    let t = String(yazi || '').trim().replace(/\s/g, '');
    if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
    return /^\d+(\.\d{1,2})?$/.test(t) ? Number(t) : NaN;
  };

  function toplamiYaz() {
    let adet = 0, tutar = 0, kalem = 0;
    liste.querySelectorAll('.kalem').forEach(function (s) {
      const m = parseInt(s.querySelector('.k-miktar').value, 10);
      const f = fiyatSayisi(s.querySelector('.k-fiyat').value);
      if (s.querySelector('.k-urun').value && m > 0) { kalem++; adet += m; if (f > 0) tutar += m * f; }
    });
    form.querySelector('.siparis-toplam').innerHTML = kalem
      ? '<span>' + kalem + ' ürün, ' + sayi(adet) + ' adet</span><strong>' + fiyatYaz(tutar) + '</strong>'
      : '<span>Henüz ürün seçilmedi</span>';
  }

  // Ürün seçilince birim fiyat katalogdaki fiyatla dolar (değiştirilebilir)
  liste.addEventListener('change', function (e) {
    if (e.target.classList.contains('k-urun')) {
      const u = katalog.find(x => String(x.urun_id) === e.target.value);
      const f = e.target.closest('.kalem').querySelector('.k-fiyat');
      if (u && u.fiyat != null) f.value = String(u.fiyat).replace('.', ',');
    }
    toplamiYaz();
  });
  liste.addEventListener('input', toplamiYaz);
  liste.addEventListener('click', function (e) {
    const sil = e.target.closest('.k-sil');
    if (!sil) return;
    sil.closest('.kalem').remove();
    if (!liste.querySelector('.kalem')) kalemEkle();
    toplamiYaz();
  });
  form.querySelector('#kalem-ekle').addEventListener('click', function () {
    kalemEkle().querySelector('.k-urun').focus();
  });
  // Tedarikçi değişince ürün listeleri o firmanın ürünleriyle yenilenir
  el.tedarikci_id.addEventListener('change', function () {
    liste.querySelectorAll('.k-urun').forEach(function (s) {
      const eski = Number(s.value);
      s.innerHTML = urunSecenekleri(eski);
    });
    toplamiYaz();
  });

  (on.kalemler && on.kalemler.length ? on.kalemler : [{}]).forEach(kalemEkle);
  toplamiYaz();
  ilkAlanaOdaklan(d);

  form.addEventListener('submit', async function (e) {
    e.preventDefault();
    hatalariTemizle(form);
    form.querySelectorAll('.kalem [aria-invalid]').forEach(g => g.removeAttribute('aria-invalid'));
    let gecerli = true;
    const tedarikciId = Number(el.tedarikci_id.value);
    const depo = depolar.find(x => String(x.depo_id) === el.depo_id.value);
    if (!tedarikciId) gecerli = alanHatasi(form, 'tedarikci_id', 'Siparişi hangi firmaya vereceğini seç.');
    if (!depo) gecerli = alanHatasi(form, 'depo_id', 'Ürünlerin geleceği depoyu seç.');

    const kalemler = [];
    const gorulen = new Set();
    let kalemHatasi = '';
    liste.querySelectorAll('.kalem').forEach(function (s) {
      const urun = s.querySelector('.k-urun'), miktar = s.querySelector('.k-miktar'), fiyat = s.querySelector('.k-fiyat');
      const bos = !urun.value && !miktar.value;
      if (bos && liste.querySelectorAll('.kalem').length > 1) return;   // boş bırakılan fazladan satır
      const m = Number(miktar.value), f = fiyatSayisi(fiyat.value);
      if (!urun.value) { urun.setAttribute('aria-invalid', 'true'); kalemHatasi = kalemHatasi || 'Her satırda bir ürün seç.'; }
      else if (gorulen.has(urun.value)) { urun.setAttribute('aria-invalid', 'true'); kalemHatasi = kalemHatasi || 'Aynı ürün iki kez yazılmış; miktarı tek satırda topla.'; }
      if (!Number.isInteger(m) || m < 1) { miktar.setAttribute('aria-invalid', 'true'); kalemHatasi = kalemHatasi || 'Miktar 1 ya da daha büyük bir tam sayı olmalı.'; }
      if (!(f > 0)) { fiyat.setAttribute('aria-invalid', 'true'); kalemHatasi = kalemHatasi || 'Birim fiyat 0\'dan büyük olmalı (örn. 749,90).'; }
      gorulen.add(urun.value);
      kalemler.push({ urun_id: Number(urun.value), miktar: m, birim_fiyat: f });
    });
    if (kalemHatasi) { gecerli = false; form.querySelector('#f-kalemler-hata').textContent = kalemHatasi; }
    if (!gecerli) {
      const ilk = form.querySelector('[aria-invalid="true"]');
      if (ilk) ilk.focus();
      return;
    }

    gonderiliyor(form, true, 'Sipariş açılıyor');
    // 1) Sipariş satırı
    let sonuc;
    try {
      sonuc = await db.from('siparis')
        .insert({ depo_id: depo.depo_id, tedarikci_id: tedarikciId, kullanici_id: OTURUM.kullanici.id })
        .select('id');
    } catch (hata) { sonuc = { error: hata }; }
    if (sonuc.error || !sonuc.data || !sonuc.data.length) {
      gonderiliyor(form, false);
      formHatasi(form, hataMetni(sonuc.error || { code: '42501' }, 'siparis'));
      return;
    }
    const siparisId = sonuc.data[0].id;

    // 2) Ürün satırları
    let detay;
    try {
      detay = await db.from('siparis_detay').insert(kalemler.map(k => Object.assign({ siparis_id: siparisId }, k)));
    } catch (hata) { detay = { error: hata }; }
    if (detay.error) {
      // Ürünsüz sipariş açıkta kalmasın: silme yetkisi yok, "İptal" yapılır
      try { await db.from('siparis').update({ siparis_durumu: 'İptal' }).eq('id', siparisId); } catch (x) { /* yine de hatayı göster */ }
      gonderiliyor(form, false);
      formHatasi(form, 'Ürünler siparişe eklenemedi, sipariş iptal edildi. ' + hataMetni(detay.error, 'siparis'));
      return;
    }

    const firmaAdi = (firmalar.find(f => f.tedarikci_id === tedarikciId) || {}).firma_adi || '';
    const tutar = kalemler.reduce((t, k) => t + k.miktar * k.birim_fiyat, 0);
    d.close();
    kayitYapildi('Sipariş açıldı (#' + siparisId + '): ' + firmaAdi + ', ' + depo.depo_adi + ', ' + kalemler.length + ' ürün, ' + fiyatYaz(tutar), 'siparis');
  });
}
