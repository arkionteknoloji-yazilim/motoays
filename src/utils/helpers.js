const slugify = (s) => {
  return String(s).toLowerCase()
    .replace(/[^a-z0-9ğüşöçıİĞÜŞÖÇ\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
};

const siteName = () => {
  return process.env.SITE_NAME || 'Ahmet PMotor';
};

const buildSeoDescription = (name, brand) => {
  const site = siteName();
  const b = brand ? brand : '';
  const base = `${name} ${b ? '(' + b + ') ' : ''}${site}`;
  const parts = [
    `${name} ${b ? b + ' ' : ''}ürünü ${site} güvencesiyle sunulur.`,
    `${name} dayanıklılık ve performans odaklı üretilmiştir.`,
    `${site} olarak hızlı teslimat ve destek sağlarız.`,
    `${name} günlük kullanım ve uzun yol için uygundur.`,
    `${b ? b + ' ' : ''}${name} stoklarımızda yer almaktadır.`,
    `${site} mağazamızda ${name} için avantajlı fiyatlar mevcuttur.`,
    `${name} kalite standartlarına uygun şekilde temin edilir.`,
    `${site} deneyimi ile ${name} satın alırken güven hissedersiniz.`,
    `${name} montaj ve uyumluluk konusunda bilgi verilir.`,
    `${site} ekibi ${name} için satış sonrası destek sunar.`,
    `${name} uzun ömür ve yüksek verim hedefiyle tasarlanmıştır.`,
    `${site} platformunda ${name} için kampanyalar düzenlenir.`,
    `${name} ${b ? b + ' ' : ''}orijinal ve garantili olarak tedarik edilir.`,
    `${site} üzerinden ${name} siparişinizi kolayca verebilirsiniz.`,
    `${name} için teknik özellikler ve kullanım önerileri sağlanır.`,
    `${site} lojistik ağı ile ${name} hızlı ve güvenli şekilde teslim edilir.`,
    `${name} müşteri memnuniyeti önceliğiyle sunulmaktadır.`,
    `${site} markası ${name} alışverişinde güvenilir bir adrestir.`,
    `${name} üretim ve kalite kontrol süreçlerinden geçmiştir.`,
    `${site} ile ${name} için iade ve değişim imkânları sunulur.`
  ];
  let s = '';
  while (s.length < 1500) {
    for (const p of parts) {
      s += ' ' + p;
      if (s.length >= 1500) break;
    }
  }
  return s.slice(0, 1500);
};

module.exports = {
  slugify,
  siteName,
  buildSeoDescription
};
