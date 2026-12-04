// stok.js — Depo stok listesi (SCRUM-29)
// Veri: v_depo_stok (depo_adi, urun_adi, miktar, kritik_stok, durum, tedarikci)
//       v_urun_katalog (marka ve fotoğraf)
// Depo seçimi Supabase'e .eq('depo_adi', ...) filtresiyle gider (WHERE depo_adi = ...).
// Arama, durum süzgeci ve sıralama gelen veri üzerinde sayfada yapılır.

iskeletiKur();

const ekran = {
  depo: '',                                  // '' = bütün depolar
  arama: '',
  durum: 'hepsi',
  siralama: { alan: 'durum', yon: 1 },       // yon: 1 artan, -1 azalan
  satirlar: [],
};

const SUTUNLAR = [
  { alan: 'urun_adi', ad: 'Ürün' },
  { alan: 'depo_adi', ad: 'Depo', sadeceHepsi: true },
  { alan: 'tedarikci', ad: 'Tedarikçi' },
  { alan: 'miktar', ad: 'Stok', sayi: false },
  { alan: 'kritik_stok', ad: 'Kritik seviye', sayi: true },
  { alan: 'durum', ad: 'Durum' },
];

document.getElementById('arama-ikon').outerHTML = ikon('ara');
document.getElementById('indir').innerHTML = ikon('indir') + '<span>Excel\'e indir</span>';
document.getElementById('yeni-hareket').innerHTML = ikon('arti') + '<span>Giriş / çıkış kaydet</span>';
document.getElementById('liste').innerHTML = yukleniyorHtml(10);

yenileDugmesi(yukle);
depolariYukle();
yukle();

// SCRUM-36: seçili depo forma hazır gelir
document.getElementById('yeni-hareket').addEventListener('click', function () {
  hareketFormunuAc({ depoAdi: ekran.depo });
});
document.addEventListener('veri-degisti', yukle);

// Arama kutusu
document.getElementById('arama').addEventListener('input', function () {
  ekran.arama = this.value.trim();
  ciz();
});

// "/" tuşu arama kutusuna götürür
document.addEventListener('keydown', function (e) {
  if (e.key === '/' && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) {
    e.preventDefault();
    document.getElementById('arama').focus();
  }
});

document.getElementById('indir').addEventListener('click', function () {
  const satirlar = gorunenSatirlar().map(s => [s.depo_adi, s.urun_adi, (KATALOG[s.urun_adi] || {}).urun_marka || '', s.tedarikci, s.miktar, s.kritik_stok, s.durum]);
  csvIndir('stok-listesi' + (ekran.depo ? '-' + ekran.depo : '') + '.csv',
    ['Depo', 'Ürün', 'Marka', 'Tedarikçi', 'Miktar', 'Kritik seviye', 'Durum'], satirlar);
});

// Depo seçim düğmeleri
async function depolariYukle() {
  try {
    const veri = await getir(db.from('v_depo_stok').select('depo_adi'));
    const depolar = [...new Set(veri.map(s => s.depo_adi))].sort((a, b) => a.localeCompare(b, 'tr'));
    const kutu = document.getElementById('depolar');
    kutu.innerHTML = ['', ...depolar].map(d =>
      '<button type="button" data-depo="' + kacir(d) + '" aria-pressed="' + (d === ekran.depo) + '">' +
      (d ? kacir(d) : 'Bütün depolar') + '</button>'
    ).join('');
    kutu.querySelectorAll('button').forEach(b => b.addEventListener('click', function () {
      ekran.depo = this.dataset.depo;
      kutu.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === this)));
      yukle();
    }));
  } catch (hata) { /* depo düğmeleri olmadan da liste çalışır */ }
}

// Supabase'den stokları çek
async function yukle() {
  const yer = document.getElementById('liste');
  let sorgu = db.from('v_depo_stok').select('*').order('urun_adi');
  if (ekran.depo) sorgu = sorgu.eq('depo_adi', ekran.depo);   // WHERE depo_adi = '...'

  try {
    const sonuc = await Promise.all([getir(sorgu), katalogGetir()]);
    ekran.satirlar = sonuc[0];
    ciz();
    guncellemeYaz();
  } catch (hata) {
    hataGoster(yer, hata, yukle);
  }
}

// Arama ve durum süzgecinden geçen, sıralanmış satırlar
function gorunenSatirlar() {
  const aranan = ekran.arama.toLocaleLowerCase('tr');
  const s = ekran.siralama;
  return ekran.satirlar
    .filter(r => ekran.durum === 'hepsi' || r.durum === ekran.durum)
    .filter(r => aramaMetni(r).includes(aranan))
    .sort(function (a, b) {
      let x = a[s.alan], y = b[s.alan];
      if (s.alan === 'durum') { x = durumBilgisi(x).sira; y = durumBilgisi(y).sira; }
      const fark = typeof x === 'number' ? x - y : String(x).localeCompare(String(y), 'tr');
      return (fark || a.urun_adi.localeCompare(b.urun_adi, 'tr')) * s.yon;
    });
}

// Arama ürün adı, marka ve tedarikçide yapılır
function aramaMetni(r) {
  return (markaliAd(r.urun_adi) + ' ' + r.tedarikci).toLocaleLowerCase('tr');
}

// Fotoğraf, marka ve ürün adı (v_urun_katalog'dan)
function urunHucresi(ad) {
  const bilgi = KATALOG[ad];
  const dugme = '<button type="button" class="urun-link" data-urun="' + kacir(ad) + '">' + kacir(ad) + '</button>';
  if (!bilgi) return dugme;
  return '<div class="urun-hucre">' + urunGorseli(ad) +
    '<span class="metin">' + (bilgi.urun_marka ? '<span class="marka-yazi">' + kacir(bilgi.urun_marka) + '</span>' : '') + dugme + '</span></div>';
}

function ciz() {
  cipleriCiz();
  tabloyuCiz();
}

// Durum çipleri: sayılar depo ve aramaya göre hesaplanır
function cipleriCiz() {
  const aranan = ekran.arama.toLocaleLowerCase('tr');
  const eslesen = ekran.satirlar.filter(r => aramaMetni(r).includes(aranan));
  const cipler = [
    { deger: 'hepsi', ad: 'Hepsi', sinif: '' },
    { deger: 'Tükendi', ad: 'Tükendi', sinif: 'yok' },
    { deger: 'Az kaldı', ad: 'Az kaldı', sinif: 'az' },
    { deger: 'Yeterli', ad: 'Yeterli', sinif: 'iyi' },
  ];
  const kutu = document.getElementById('cipler');
  kutu.innerHTML = cipler.map(function (c) {
    const sayisi = c.deger === 'hepsi' ? eslesen.length : eslesen.filter(r => r.durum === c.deger).length;
    return '<button type="button" class="cip" data-durum="' + kacir(c.deger) + '" aria-pressed="' + (ekran.durum === c.deger) + '">' +
      (c.sinif ? '<i class="' + c.sinif + '"></i>' : '') + kacir(c.ad) + ' <span class="say">' + sayisi + '</span></button>';
  }).join('');
  kutu.querySelectorAll('.cip').forEach(b => b.addEventListener('click', function () {
    ekran.durum = this.dataset.durum;
    ciz();
    document.querySelector('.cip[data-durum="' + CSS.escape(ekran.durum) + '"]').focus();
  }));
}

function tabloyuCiz() {
  const yer = document.getElementById('liste');
  const satirlar = gorunenSatirlar();
  const hepsi = !ekran.depo;
  document.getElementById('sonuc').textContent = satirlar.length + ' kayıt gösteriliyor';

  if (satirlar.length === 0) {
    yer.innerHTML = '<div class="tablo-kutu">' + bosHtml('Eşleşen ürün yok', 'Aramayı ya da durum süzgecini değiştirip tekrar deneyin.') + '</div>';
    return;
  }

  // Çubuklar için ortak ölçek: listedeki en büyük miktar ya da kritik seviye
  const enBuyuk = Math.max(1, ...satirlar.map(r => Math.max(r.miktar, r.kritik_stok)));

  const baslik = SUTUNLAR.filter(c => hepsi || !c.sadeceHepsi).map(function (c) {
    const aktif = ekran.siralama.alan === c.alan;
    const sort = aktif ? ' aria-sort="' + (ekran.siralama.yon === 1 ? 'ascending' : 'descending') + '"' : '';
    const ok = aktif ? (ekran.siralama.yon === 1 ? 'yukari' : 'asagi') : 'sirala';
    return '<th' + sort + (c.sayi ? ' class="sayi"' : '') + '><button type="button" class="sirala" data-alan="' + c.alan + '">' +
      kacir(c.ad) + ikon(ok) + '</button></th>';
  }).join('');

  const govde = satirlar.map(function (r) {
    const d = durumBilgisi(r.durum);
    const dolgu = (r.miktar / enBuyuk) * 100;
    const cizgi = (r.kritik_stok / enBuyuk) * 100;
    // s-* sınıfları dar ekranda satırı karta çevirir (css: .stok-tablo)
    return '<tr>' +
      '<td class="s-urun" data-l="Ürün">' + urunHucresi(r.urun_adi) + '</td>' +
      (hepsi ? '<td class="s-depo" data-l="Depo">' + kacir(r.depo_adi) + '</td>' : '') +
      '<td class="s-firma" data-l="Tedarikçi"><span class="firma-adi">' + firmaLogosu(r.tedarikci, 'kucuk') + kacir(r.tedarikci) + '</span></td>' +
      '<td class="s-stok" data-l="Stok"><div class="seviye ' + d.sinif + '" role="img" aria-label="Stok ' + sayi(r.miktar) + ', kritik seviye ' + sayi(r.kritik_stok) + '">' +
        '<div class="cubuk"><b style="width:' + dolgu + '%"></b><i style="left:' + cizgi + '%"></i></div>' +
        '<span>' + sayi(r.miktar) + '</span></div></td>' +
      '<td class="sayi s-kritik" data-l="Kritik seviye">' + sayi(r.kritik_stok) + '</td>' +
      '<td class="s-durum" data-l="Durum">' + durumRozeti(r.durum) + '</td>' +
    '</tr>';
  }).join('');

  yer.innerHTML = '<div class="tablo-kutu"><table class="yigin stok-tablo' + (hepsi ? '' : ' tek-depo') + '"><thead><tr>' + baslik + '</tr></thead><tbody>' + govde + '</tbody></table></div>';

  yer.querySelectorAll('.sirala').forEach(b => b.addEventListener('click', function () {
    const alan = this.dataset.alan;
    if (ekran.siralama.alan === alan) ekran.siralama.yon *= -1;
    else ekran.siralama = { alan: alan, yon: 1 };
    tabloyuCiz();
    document.querySelector('.sirala[data-alan="' + alan + '"]').focus();
  }));
  siralamaSeciminiEsle();
}

// Dar ekranda tablo karta dönüşünce sütun başlıkları gizlenir; sıralama bu kutudan seçilir
const SIRALAMALAR = {
  'durum:1': 'Önce eksik olanlar',
  'urun_adi:1': 'Ada göre (A-Z)',
  'miktar:1': 'Stok: azdan çoğa',
  'miktar:-1': 'Stok: çoktan aza',
  'depo_adi:1': 'Depoya göre',
  'tedarikci:1': 'Tedarikçiye göre',
};

(function siralamaKutusunuKur() {
  const kutu = document.getElementById('kart-sirala');
  if (!kutu) return;
  kutu.innerHTML = Object.keys(SIRALAMALAR).map(k => '<option value="' + k + '">' + SIRALAMALAR[k] + '</option>').join('');
  kutu.addEventListener('change', function () {
    const p = this.value.split(':');
    ekran.siralama = { alan: p[0], yon: Number(p[1]) };
    tabloyuCiz();
  });
  document.getElementById('kart-sirala-ikon').outerHTML = ikon('asagi');
})();

function siralamaSeciminiEsle() {
  const kutu = document.getElementById('kart-sirala');
  if (!kutu) return;
  const anahtar = ekran.siralama.alan + ':' + ekran.siralama.yon;
  let ozel = kutu.querySelector('option[data-ozel]');
  if (SIRALAMALAR[anahtar]) { if (ozel) ozel.remove(); kutu.value = anahtar; return; }
  // Sütun başlığından seçilen ve listede olmayan sıralama
  if (!ozel) { ozel = document.createElement('option'); ozel.dataset.ozel = '1'; kutu.appendChild(ozel); }
  ozel.value = anahtar;
  ozel.textContent = 'Tablodaki sıralama';
  kutu.value = anahtar;
}
