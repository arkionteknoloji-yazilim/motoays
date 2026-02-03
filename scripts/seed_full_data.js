const mysql = require('mysql2/promise');
const dotenv = require('dotenv');
dotenv.config();

const PART_CATEGORIES = [
  {
    name: 'Motor ve Mekanik Aksam',
    subs: [
      'Silindir', 'Silindir Kapağı', 'Piston', 'Segman', 'Krank Mili', 'Biyel Kolu',
      'Eksantrik Mili', 'Supap (Emme / Egzoz)', 'Supap Yayları', 'Supap Keçeleri',
      'Motor Blok', 'Karter', 'Yağ Karteri', 'Balans Mili', 'Motor Takozları', 'Motor Conta Takımı'
    ]
  },
  {
    name: 'Yakıt Sistemi',
    subs: [
      'Karbüratör', 'Karbüratör Diyaframı', 'Karbüratör Tamir Seti', 'Enjektör',
      'Yakıt Pompası', 'Yakıt Filtresi', 'Yakıt Musluğu', 'Gaz Kelebeği', 'Gaz Teli'
    ]
  },
  {
    name: 'Ateşleme ve Elektrik Sistemi',
    subs: [
      'Akü', 'Buji', 'Buji Kablosu', 'Ateşleme Bobini', 'CDI', 'ECU', 'Regülatör',
      'Şarj Dinamosu (Stator)', 'Volan', 'Kontak Anahtarı', 'Elektrik Tesisatı', 'Sensörler'
    ]
  },
  {
    name: 'Şanzıman ve Aktarma',
    subs: [
      'Debriyaj Balatası', 'Debriyaj Teli', 'Debriyaj Sepeti', 'Debriyaj Baskı Plakası',
      'Vites Dişlileri', 'Şanzıman Dişli Seti', 'Zincir', 'Ön Dişli', 'Arka Dişli',
      'Zincir Dişli Seti', 'Kayış (Scooter)'
    ]
  },
  {
    name: 'Fren Sistemi',
    subs: [
      'Ön Fren Diski', 'Arka Fren Diski', 'Fren Balatası', 'Fren Kolu', 'Fren Ana Merkezi',
      'Fren Hidrolik Hortumu', 'Fren Kaliperi', 'Kampana Fren Parçaları'
    ]
  },
  {
    name: 'Süspansiyon ve Direksiyon',
    subs: [
      'Ön Amortisör', 'Arka Amortisör', 'Amortisör Keçesi', 'Maşa Borusu', 'Maşa Kelepçesi',
      'Direksiyon Mili', 'Direksiyon Rulmanı', 'Gidon'
    ]
  },
  {
    name: 'Jant ve Tekerlek Aksamı',
    subs: [
      'Ön Jant', 'Arka Jant', 'Jant Teli', 'Jant Göbeği', 'Tekerlek Rulmanı', 'Aks Mili', 'Spacer (Ara Burç)'
    ]
  },
  {
    name: 'Lastik',
    subs: [
      'Ön Lastik', 'Arka Lastik', 'Ön & Arka Lastik Seti',
      'Scooter Lastiği', 'Şehir (Commuter) Lastiği', 'Touring Lastiği', 'Sport / Racing Lastiği',
      'Enduro Lastiği', 'Cross / MX Lastiği', 'Adventure Lastiği',
      'Tubeless Lastik', 'Tube Type Lastik',
      'Asfalt Lastiği', 'Arazi Lastiği', 'Karma (50/50) Lastik'
    ]
  },
  {
    name: 'Egzoz Sistemi',
    subs: [
      'Egzoz Borusu', 'Susturucu', 'Egzoz Contası', 'Egzoz Kelepçesi', 'Oksijen Sensörü'
    ]
  },
  {
    name: 'Gövde ve Kaporta',
    subs: [
      'Ön Grenaj', 'Yan Grenaj', 'Arka Grenaj', 'Çamurluk', 'Sele', 'Depo', 'Depo Kapağı', 'Yan Kapaklar'
    ]
  },
  {
    name: 'Aydınlatma ve Sinyalizasyon',
    subs: [
      'Far', 'Stop Lambası', 'Sinyal', 'Plaka Lambası', 'Ampul', 'LED Aydınlatma'
    ]
  },
  {
    name: 'Kumanda ve Kontroller',
    subs: [
      'Gaz Kolu', 'Fren Kolu', 'Debriyaj Kolu', 'Elcik', 'Ayna', 'Gösterge Paneli'
    ]
  },
  {
    name: 'Soğutma Sistemi',
    subs: [
      'Radyatör', 'Radyatör Fanı', 'Termostat', 'Su Pompası', 'Hortumlar'
    ]
  },
  {
    name: 'Conta – Keçe – Rulman',
    subs: [
      'Conta', 'O-Ring', 'Yağ Keçesi', 'Rulman', 'Burç'
    ]
  },
  {
    name: 'Bakım ve Sarf Ürünleri',
    subs: [
      'Motor Yağı', 'Fren Hidroliği', 'Antifriz', 'Hava Filtresi', 'Yağ Filtresi', 'Zincir Yağı'
    ]
  },
  {
    name: 'Aksesuar ve Koruma',
    subs: [
      'Motor Koruma Demiri', 'Zincir Kilidi', 'Alarm', 'Çanta & Sele Çantası', 'Telefon Tutucu'
    ]
  },
  {
    name: 'Vida ve Bağlantı Elemanları',
    subs: [
      'Civata', 'Somun', 'Pul', 'Klips', 'Montaj Setleri'
    ]
  }
];

const BRAND_STRUCTURE = [
  {
    name: 'Japon Markaları',
    subs: ['Honda', 'Yamaha', 'Kawasaki', 'Suzuki']
  },
  {
    name: 'Avrupa Markaları',
    subs: [
      {
        name: 'Almanya',
        subs: ['BMW Motorrad']
      },
      {
        name: 'İtalya',
        subs: ['Ducati', 'Aprilia', 'Moto Guzzi', 'Benelli', 'MV Agusta']
      },
      {
        name: 'Avusturya',
        subs: ['KTM', 'Husqvarna', 'GasGas']
      },
      {
        name: 'İspanya',
        subs: ['Rieju']
      },
      {
        name: 'Fransa',
        subs: ['Peugeot Motocycles', 'Sherco']
      },
      {
        name: 'İngiltere',
        subs: ['Triumph', 'Norton']
      }
    ]
  },
  {
    name: 'Amerikan Markaları',
    subs: ['Harley-Davidson', 'Indian Motorcycle', 'Buell']
  },
  {
    name: 'Hint Markaları',
    subs: ['Bajaj', 'TVS', 'Hero', 'Royal Enfield', 'Mahindra']
  },
  {
    name: 'Çin Menşeli Markalar',
    subs: [
      'CFMOTO', 'Zontes', 'QJMotor', 'Voge', 'Loncin', 'Lifan',
      'Mondial', 'Kuba', 'RKS', 'Arora', 'Falcon', 'Kanuni',
      'Motolux', 'Yuki', 'Kral Motor', 'Asya Motor', 'Tayo', 'Volta'
    ]
  },
  {
    name: 'Güney Kore Markaları',
    subs: ['Hyosung', 'Daelim']
  },
  {
    name: 'Tayvan Markaları',
    subs: ['Kymco', 'SYM']
  },
  {
    name: 'Elektrikli Motosiklet & Scooter Markaları',
    subs: [
      'Volta', 'Arora Elektrikli', 'Kuba Elektrikli', 'Motolux Elektrikli',
      'Citycoco', 'Super Soco', 'Horwin', 'Niu', 'Silence'
    ]
  },
  {
    name: 'Yerli & Türkiye Markaları',
    subs: [
      'Mondial', 'Kuba', 'RKS', 'Arora', 'Kanuni', 'Motolux',
      'Volta', 'Yuki', 'Kral', 'Asya Motor'
    ]
  }
];

const ATTRIBUTES = [
  'Lastik Ölçüsü',
  'Lastik Hız Endeksi',
  'Lastik Yük Endeksi',
  'Lastik DOT',
  'Lastik Mevsim',
  'Lastik Konum', // Ön/Arka
  'Marka',
  'Model'
];

async function seed() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'ahmetpmotor'
  });

  try {
    console.log('Clearing existing categories and attributes...');
    await conn.query('SET FOREIGN_KEY_CHECKS = 0');
    await conn.query('TRUNCATE TABLE ProductCategory');
    await conn.query('TRUNCATE TABLE ProductAttributeValue');
    await conn.query('TRUNCATE TABLE Category');
    await conn.query('TRUNCATE TABLE Attribute');
    // Optional: Clear Products if they are mock data
    await conn.query('TRUNCATE TABLE Product'); 
    await conn.query('TRUNCATE TABLE Inventory');
    await conn.query('TRUNCATE TABLE StockMovement');
    await conn.query('TRUNCATE TABLE CartItem');
    await conn.query('TRUNCATE TABLE OrderItem');
    // Keeping Orders and Carts but they will be empty effectively if items are gone.
    // Actually, to be clean:
    await conn.query('TRUNCATE TABLE `Order`');
    await conn.query('TRUNCATE TABLE Cart');
    await conn.query('TRUNCATE TABLE Shipment');
    await conn.query('TRUNCATE TABLE Invoice');
    await conn.query('TRUNCATE TABLE Payment');
    await conn.query('SET FOREIGN_KEY_CHECKS = 1');

    console.log('Inserting Attributes...');
    for (const attr of ATTRIBUTES) {
      await conn.query('INSERT INTO Attribute (name) VALUES (?)', [attr]);
    }

    console.log('Inserting Part Categories...');
    let sortOrder = 10;
    for (const cat of PART_CATEGORIES) {
      const [res] = await conn.query(
        'INSERT INTO Category (name, type, sort_order) VALUES (?, ?, ?)',
        [cat.name, 'PART', sortOrder]
      );
      const parentId = res.insertId;
      sortOrder += 10;

      if (cat.subs) {
        let subOrder = 10;
        for (const sub of cat.subs) {
          await conn.query(
            'INSERT INTO Category (name, type, parent_id, sort_order) VALUES (?, ?, ?, ?)',
            [sub, 'PART', parentId, subOrder]
          );
          subOrder += 10;
        }
      }
    }

    console.log('Inserting Brand Categories...');
    sortOrder = 10;
    const brandsRootRes = await conn.query('INSERT INTO Category (name, type, sort_order) VALUES (?, ?, ?)', ['Motosiklet Markaları', 'BRAND', 1]);
    const brandsRootId = brandsRootRes[0].insertId;

    for (const group of BRAND_STRUCTURE) {
      const [res] = await conn.query(
        'INSERT INTO Category (name, type, parent_id, sort_order) VALUES (?, ?, ?, ?)',
        [group.name, 'BRAND', brandsRootId, sortOrder]
      );
      const groupId = res.insertId;
      sortOrder += 10;

      if (group.subs) {
        let subOrder = 10;
        for (const sub of group.subs) {
          if (typeof sub === 'string') {
            await conn.query(
              'INSERT INTO Category (name, type, parent_id, sort_order) VALUES (?, ?, ?, ?)',
              [sub, 'BRAND', groupId, subOrder]
            );
          } else if (typeof sub === 'object') {
             // Country group inside region (e.g. Germany inside Europe)
             const [subRes] = await conn.query(
              'INSERT INTO Category (name, type, parent_id, sort_order) VALUES (?, ?, ?, ?)',
              [sub.name, 'BRAND', groupId, subOrder]
             );
             const subId = subRes.insertId;
             if (sub.subs) {
                let deepOrder = 10;
                for (const deepSub of sub.subs) {
                  await conn.query(
                    'INSERT INTO Category (name, type, parent_id, sort_order) VALUES (?, ?, ?, ?)',
                    [deepSub, 'BRAND', subId, deepOrder]
                  );
                  deepOrder += 10;
                }
             }
          }
          subOrder += 10;
        }
      }
    }

    // Insert "Tüm Markalara Uyumlu" category
    await conn.query('INSERT INTO Category (name, type, sort_order) VALUES (?, ?, ?)', ['Tüm Markalara Uyumlu (Evrensel)', 'UNIVERSAL', 900]);

    console.log('Done!');
  } catch (e) {
    console.error(e);
  } finally {
    await conn.end();
  }
}

seed();
