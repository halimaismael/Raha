// ============================================================
// Référentiel des pays Raha — SOURCE UNIQUE de la configuration par pays.
//
// Utilisé par :
//   - prisma/seed-countries.js (crée / met à jour les pays, villes et
//     services en base : `npm run seed:countries`)
//   - scripts/generate-country-sql.js (régénère les INSERT de la migration)
//
// Chaque pays reprend la même configuration commune (devise, indicatif,
// fuseau, langue, carte, vitesse moyenne, paiement, SMS, documents) :
// on ne remplit que ce qui diffère d'un pays à l'autre.
//
// ⚠️ À valider sur le terrain avant ouverture réelle d'un pays :
//   - fournisseurs de paiement (paymentProviders) : liste indicative des
//     opérateurs mobile money présents, aucun contrat n'est signé ;
//   - coût des SMS (smsUnitCostUsdCents) : laissé vide tant qu'un devis
//     fournisseur n'est pas obtenu ;
//   - documents chauffeurs (driverDocuments) : liste générique par défaut.
// ============================================================

// Documents demandés par défaut aux chauffeurs / propriétaires de véhicule.
const DEFAULT_DRIVER_DOCUMENTS = [
  { key: 'ID_CARD', label: "Pièce d'identité", required: true },
  { key: 'DRIVING_LICENSE', label: 'Permis de conduire', required: true },
  { key: 'VEHICLE_REGISTRATION', label: 'Carte grise', required: true },
  { key: 'INSURANCE', label: "Attestation d'assurance", required: true },
];

// Pays européens : on ajoute le contrôle technique.
const EUROPE_DRIVER_DOCUMENTS = [
  ...DEFAULT_DRIVER_DOCUMENTS,
  { key: 'TECHNICAL_INSPECTION', label: 'Contrôle technique', required: true },
];

// Valeurs communes, dupliquées pour chaque pays puis surchargées.
const COMMON = {
  active: true,
  mapLatitudeDelta: 0.3,
  mapLongitudeDelta: 0.3,
  averageSpeedKmh: 30,
  paymentProviders: [],
  smsProvider: 'TWILIO',
  smsUnitCostUsdCents: null,
  driverDocuments: DEFAULT_DRIVER_DOCUMENTS,
  weatherUrl: null,
};

// cities : [nom, lat, lng, isCapital?]
// La première ville est la ville principale (centre de la carte).
const COUNTRIES = [
  {
    id: 'KM', iso3: 'COM', name: 'Comores', nameEn: 'Comoros', flag: '🇰🇲',
    currency: 'KMF', currencyDecimals: 0, dialCode: '+269', timezone: 'Indian/Comoro',
    defaultLocale: 'fr', languages: ['fr', 'ar', 'zdj'],
    // Valeurs historiques de l'app (GRANDE_COMORE_REGION, 28 km/h)
    mapCenterLat: -11.62, mapCenterLng: 43.32, mapLatitudeDelta: 0.55, mapLongitudeDelta: 0.4,
    averageSpeedKmh: 28,
    paymentProviders: ['HOLLUPAY', 'MVOLA', 'HURI_MONEY'],
    smsProvider: 'GENERIC_HTTP',
    weatherUrl: 'https://meteocomores.km/',
    cities: [
      ['Moroni', -11.7042, 43.2402, true],
      ['Mitsamiouli', -11.3833, 43.2833],
      ['Foumbouni', -11.8833, 43.6167],
      ['Mbéni', -11.5, 43.3833],
      ['Ouzioini', -11.6, 43.4],
      ['Mitsoudjé', -11.8, 43.28],
      ['Dembéni', -11.65, 43.4],
      ['Mutsamudu', -12.1675, 44.3994],
      ['Fomboni', -12.28, 43.7425],
    ],
  },
  {
    id: 'FR', iso3: 'FRA', name: 'France', nameEn: 'France', flag: '🇫🇷',
    currency: 'EUR', currencyDecimals: 2, dialCode: '+33', timezone: 'Europe/Paris',
    defaultLocale: 'fr', languages: ['fr'],
    mapCenterLat: 48.8566, mapCenterLng: 2.3522, mapLatitudeDelta: 0.12, mapLongitudeDelta: 0.12,
    averageSpeedKmh: 25,
    paymentProviders: ['CARD'],
    driverDocuments: EUROPE_DRIVER_DOCUMENTS,
    cities: [
      ['Paris', 48.8566, 2.3522, true], ['Lyon', 45.764, 4.8357], ['Marseille', 43.2965, 5.3698],
      ['Toulouse', 43.6047, 1.4442], ['Nice', 43.7102, 7.262], ['Nantes', 47.2184, -1.5536],
      ['Strasbourg', 48.5734, 7.7521], ['Bordeaux', 44.8378, -0.5792], ['Lille', 50.6292, 3.0573],
    ],
  },
  {
    id: 'CU', iso3: 'CUB', name: 'Cuba', nameEn: 'Cuba', flag: '🇨🇺',
    currency: 'CUP', currencyDecimals: 2, dialCode: '+53', timezone: 'America/Havana',
    defaultLocale: 'es', languages: ['es'],
    mapCenterLat: 23.1136, mapCenterLng: -82.3666,
    paymentProviders: ['TRANSFERMOVIL', 'ENZONA'],
    cities: [['La Havane', 23.1136, -82.3666, true], ['Santiago de Cuba', 20.0247, -75.8219], ['Camagüey', 21.3808, -77.9169]],
  },
  {
    id: 'ER', iso3: 'ERI', name: 'Érythrée', nameEn: 'Eritrea', flag: '🇪🇷',
    currency: 'ERN', currencyDecimals: 2, dialCode: '+291', timezone: 'Africa/Asmara',
    defaultLocale: 'en', languages: ['ti', 'ar', 'en'],
    mapCenterLat: 15.3229, mapCenterLng: 38.9251,
    cities: [['Asmara', 15.3229, 38.9251, true], ['Keren', 15.7778, 38.4511], ['Massawa', 15.6097, 39.4500]],
  },
  {
    id: 'SO', iso3: 'SOM', name: 'Somalie', nameEn: 'Somalia', flag: '🇸🇴',
    currency: 'SOS', currencyDecimals: 2, dialCode: '+252', timezone: 'Africa/Mogadishu',
    defaultLocale: 'ar', languages: ['so', 'ar'],
    mapCenterLat: 2.0469, mapCenterLng: 45.3182,
    paymentProviders: ['EVC_PLUS', 'ZAAD', 'SAHAL'],
    cities: [['Mogadiscio', 2.0469, 45.3182, true], ['Hargeisa', 9.5600, 44.0650], ['Kismayo', -0.3582, 42.5454]],
  },
  {
    id: 'LY', iso3: 'LBY', name: 'Libye', nameEn: 'Libya', flag: '🇱🇾',
    currency: 'LYD', currencyDecimals: 3, dialCode: '+218', timezone: 'Africa/Tripoli',
    defaultLocale: 'ar', languages: ['ar'],
    mapCenterLat: 32.8872, mapCenterLng: 13.1913,
    paymentProviders: ['SADAD'],
    cities: [['Tripoli', 32.8872, 13.1913, true], ['Benghazi', 32.1167, 20.0667], ['Misrata', 32.3754, 15.0925]],
  },
  {
    id: 'YE', iso3: 'YEM', name: 'Yémen', nameEn: 'Yemen', flag: '🇾🇪',
    currency: 'YER', currencyDecimals: 2, dialCode: '+967', timezone: 'Asia/Aden',
    defaultLocale: 'ar', languages: ['ar'],
    mapCenterLat: 15.3694, mapCenterLng: 44.1910,
    cities: [['Sanaa', 15.3694, 44.1910, true], ['Aden', 12.7855, 45.0187], ['Taïz', 13.5795, 44.0209]],
  },
  {
    id: 'BI', iso3: 'BDI', name: 'Burundi', nameEn: 'Burundi', flag: '🇧🇮',
    currency: 'BIF', currencyDecimals: 0, dialCode: '+257', timezone: 'Africa/Bujumbura',
    defaultLocale: 'fr', languages: ['rn', 'fr', 'en'],
    mapCenterLat: -3.3614, mapCenterLng: 29.3599,
    paymentProviders: ['ECOCASH', 'LUMICASH'],
    cities: [['Bujumbura', -3.3614, 29.3599], ['Gitega', -3.4271, 29.9246, true], ['Ngozi', -2.9075, 29.8306]],
  },
  {
    id: 'CF', iso3: 'CAF', name: 'République centrafricaine', nameEn: 'Central African Republic', flag: '🇨🇫',
    currency: 'XAF', currencyDecimals: 0, dialCode: '+236', timezone: 'Africa/Bangui',
    defaultLocale: 'fr', languages: ['fr', 'sg'],
    mapCenterLat: 4.3947, mapCenterLng: 18.5582,
    paymentProviders: ['ORANGE_MONEY', 'MOOV_MONEY'],
    cities: [['Bangui', 4.3947, 18.5582, true], ['Bimbo', 4.2567, 18.4158], ['Berbérati', 4.2612, 15.7922]],
  },
  {
    id: 'TD', iso3: 'TCD', name: 'Tchad', nameEn: 'Chad', flag: '🇹🇩',
    currency: 'XAF', currencyDecimals: 0, dialCode: '+235', timezone: 'Africa/Ndjamena',
    defaultLocale: 'fr', languages: ['fr', 'ar'],
    mapCenterLat: 12.1348, mapCenterLng: 15.0557,
    paymentProviders: ['AIRTEL_MONEY', 'MOOV_MONEY'],
    cities: [["N'Djaména", 12.1348, 15.0557, true], ['Moundou', 8.5667, 16.0833], ['Abéché', 13.8292, 20.8324]],
  },
  {
    id: 'GW', iso3: 'GNB', name: 'Guinée-Bissau', nameEn: 'Guinea-Bissau', flag: '🇬🇼',
    currency: 'XOF', currencyDecimals: 0, dialCode: '+245', timezone: 'Africa/Bissau',
    defaultLocale: 'pt', languages: ['pt'],
    mapCenterLat: 11.8817, mapCenterLng: -15.6170,
    paymentProviders: ['ORANGE_MONEY', 'MTN_MOMO'],
    cities: [['Bissau', 11.8817, -15.6170, true], ['Bafatá', 12.1667, -14.6667], ['Gabú', 12.2833, -14.2167]],
  },
  {
    id: 'CG', iso3: 'COG', name: 'République du Congo', nameEn: 'Republic of the Congo', flag: '🇨🇬',
    currency: 'XAF', currencyDecimals: 0, dialCode: '+242', timezone: 'Africa/Brazzaville',
    defaultLocale: 'fr', languages: ['fr', 'ln', 'kg'],
    mapCenterLat: -4.2634, mapCenterLng: 15.2429,
    paymentProviders: ['MTN_MOMO', 'AIRTEL_MONEY'],
    cities: [['Brazzaville', -4.2634, 15.2429, true], ['Pointe-Noire', -4.7692, 11.8664], ['Dolisie', -4.1983, 12.6667]],
  },
  {
    id: 'CD', iso3: 'COD', name: 'République démocratique du Congo', nameEn: 'Democratic Republic of the Congo', flag: '🇨🇩',
    currency: 'CDF', currencyDecimals: 2, dialCode: '+243', timezone: 'Africa/Kinshasa',
    defaultLocale: 'fr', languages: ['fr', 'ln', 'sw'],
    mapCenterLat: -4.4419, mapCenterLng: 15.2663,
    paymentProviders: ['MPESA', 'ORANGE_MONEY', 'AIRTEL_MONEY'],
    cities: [['Kinshasa', -4.4419, 15.2663, true], ['Lubumbashi', -11.6876, 27.5026], ['Goma', -1.6585, 29.2203], ['Kisangani', 0.5153, 25.1910]],
  },
  {
    id: 'GN', iso3: 'GIN', name: 'Guinée', nameEn: 'Guinea', flag: '🇬🇳',
    currency: 'GNF', currencyDecimals: 0, dialCode: '+224', timezone: 'Africa/Conakry',
    defaultLocale: 'fr', languages: ['fr'],
    mapCenterLat: 9.6412, mapCenterLng: -13.5784,
    paymentProviders: ['ORANGE_MONEY', 'MTN_MOMO'],
    cities: [['Conakry', 9.6412, -13.5784, true], ['Kankan', 10.3854, -9.3057], ['Labé', 11.3182, -12.2833]],
  },
  {
    id: 'GQ', iso3: 'GNQ', name: 'Guinée équatoriale', nameEn: 'Equatorial Guinea', flag: '🇬🇶',
    currency: 'XAF', currencyDecimals: 0, dialCode: '+240', timezone: 'Africa/Malabo',
    defaultLocale: 'es', languages: ['es', 'fr', 'pt'],
    mapCenterLat: 3.7504, mapCenterLng: 8.7371,
    cities: [['Malabo', 3.7504, 8.7371, true], ['Bata', 1.8639, 9.7658]],
  },
  {
    id: 'CV', iso3: 'CPV', name: 'Cabo Verde', nameEn: 'Cabo Verde', flag: '🇨🇻',
    currency: 'CVE', currencyDecimals: 2, dialCode: '+238', timezone: 'Atlantic/Cape_Verde',
    defaultLocale: 'pt', languages: ['pt'],
    mapCenterLat: 14.9330, mapCenterLng: -23.5133,
    paymentProviders: ['CARD'],
    cities: [['Praia', 14.9330, -23.5133, true], ['Mindelo', 16.8901, -24.9804]],
  },
  {
    id: 'TG', iso3: 'TGO', name: 'Togo', nameEn: 'Togo', flag: '🇹🇬',
    currency: 'XOF', currencyDecimals: 0, dialCode: '+228', timezone: 'Africa/Lome',
    defaultLocale: 'fr', languages: ['fr'],
    mapCenterLat: 6.1375, mapCenterLng: 1.2123,
    paymentProviders: ['TMONEY', 'FLOOZ'],
    cities: [['Lomé', 6.1375, 1.2123, true], ['Sokodé', 8.9833, 1.1333], ['Kara', 9.5511, 1.1861]],
  },
  {
    id: 'BJ', iso3: 'BEN', name: 'Bénin', nameEn: 'Benin', flag: '🇧🇯',
    currency: 'XOF', currencyDecimals: 0, dialCode: '+229', timezone: 'Africa/Porto-Novo',
    defaultLocale: 'fr', languages: ['fr'],
    mapCenterLat: 6.3703, mapCenterLng: 2.3912,
    paymentProviders: ['MTN_MOMO', 'MOOV_MONEY'],
    cities: [['Cotonou', 6.3703, 2.3912], ['Porto-Novo', 6.4969, 2.6289, true], ['Parakou', 9.3372, 2.6303]],
  },
  {
    id: 'NE', iso3: 'NER', name: 'Niger', nameEn: 'Niger', flag: '🇳🇪',
    currency: 'XOF', currencyDecimals: 0, dialCode: '+227', timezone: 'Africa/Niamey',
    defaultLocale: 'fr', languages: ['fr', 'ha'],
    mapCenterLat: 13.5116, mapCenterLng: 2.1254,
    paymentProviders: ['AIRTEL_MONEY', 'MOOV_MONEY'],
    cities: [['Niamey', 13.5116, 2.1254, true], ['Zinder', 13.8050, 8.9883], ['Maradi', 13.5000, 7.1017]],
  },
  {
    id: 'ML', iso3: 'MLI', name: 'Mali', nameEn: 'Mali', flag: '🇲🇱',
    currency: 'XOF', currencyDecimals: 0, dialCode: '+223', timezone: 'Africa/Bamako',
    defaultLocale: 'fr', languages: ['fr', 'bm'],
    mapCenterLat: 12.6392, mapCenterLng: -8.0029,
    paymentProviders: ['ORANGE_MONEY', 'MOOV_MONEY', 'WAVE'],
    cities: [['Bamako', 12.6392, -8.0029, true], ['Sikasso', 11.3176, -5.6665], ['Ségou', 13.4317, -6.2157]],
  },
  {
    id: 'SL', iso3: 'SLE', name: 'Sierra Leone', nameEn: 'Sierra Leone', flag: '🇸🇱',
    currency: 'SLE', currencyDecimals: 2, dialCode: '+232', timezone: 'Africa/Freetown',
    defaultLocale: 'en', languages: ['en'],
    mapCenterLat: 8.4657, mapCenterLng: -13.2317,
    paymentProviders: ['ORANGE_MONEY', 'AFRIMONEY'],
    cities: [['Freetown', 8.4657, -13.2317, true], ['Bo', 7.9647, -11.7383], ['Kenema', 7.8767, -11.1875]],
  },
  {
    id: 'VA', iso3: 'VAT', name: 'État de la Cité du Vatican', nameEn: 'Vatican City', flag: '🇻🇦',
    currency: 'EUR', currencyDecimals: 2, dialCode: '+39', timezone: 'Europe/Vatican',
    defaultLocale: 'it', languages: ['it', 'la'],
    mapCenterLat: 41.9029, mapCenterLng: 12.4534, mapLatitudeDelta: 0.02, mapLongitudeDelta: 0.02,
    averageSpeedKmh: 20,
    paymentProviders: ['CARD'],
    driverDocuments: EUROPE_DRIVER_DOCUMENTS,
    cities: [['Cité du Vatican', 41.9029, 12.4534, true]],
  },
  {
    id: 'SM', iso3: 'SMR', name: 'Saint-Marin', nameEn: 'San Marino', flag: '🇸🇲',
    currency: 'EUR', currencyDecimals: 2, dialCode: '+378', timezone: 'Europe/San_Marino',
    defaultLocale: 'it', languages: ['it'],
    mapCenterLat: 43.9424, mapCenterLng: 12.4578, mapLatitudeDelta: 0.12, mapLongitudeDelta: 0.12,
    paymentProviders: ['CARD'],
    driverDocuments: EUROPE_DRIVER_DOCUMENTS,
    cities: [['Saint-Marin', 43.9424, 12.4578, true], ['Serravalle', 43.9683, 12.4811], ['Borgo Maggiore', 43.9415, 12.4485]],
  },
  {
    id: 'LI', iso3: 'LIE', name: 'Liechtenstein', nameEn: 'Liechtenstein', flag: '🇱🇮',
    currency: 'CHF', currencyDecimals: 2, dialCode: '+423', timezone: 'Europe/Vaduz',
    defaultLocale: 'de', languages: ['de'],
    mapCenterLat: 47.1410, mapCenterLng: 9.5209, mapLatitudeDelta: 0.2, mapLongitudeDelta: 0.15,
    paymentProviders: ['CARD'],
    driverDocuments: EUROPE_DRIVER_DOCUMENTS,
    cities: [['Vaduz', 47.1410, 9.5209, true], ['Schaan', 47.1650, 9.5096]],
  },
  {
    id: 'NR', iso3: 'NRU', name: 'Nauru', nameEn: 'Nauru', flag: '🇳🇷',
    currency: 'AUD', currencyDecimals: 2, dialCode: '+674', timezone: 'Pacific/Nauru',
    defaultLocale: 'en', languages: ['en', 'na'],
    mapCenterLat: -0.5228, mapCenterLng: 166.9315, mapLatitudeDelta: 0.06, mapLongitudeDelta: 0.06,
    paymentProviders: ['CARD'],
    cities: [['Yaren', -0.5477, 166.9209, true]],
  },
  {
    id: 'TV', iso3: 'TUV', name: 'Tuvalu', nameEn: 'Tuvalu', flag: '🇹🇻',
    currency: 'AUD', currencyDecimals: 2, dialCode: '+688', timezone: 'Pacific/Funafuti',
    defaultLocale: 'en', languages: ['en', 'tvl'],
    mapCenterLat: -8.5211, mapCenterLng: 179.1983, mapLatitudeDelta: 0.1, mapLongitudeDelta: 0.1,
    paymentProviders: ['CARD'],
    cities: [['Funafuti', -8.5211, 179.1983, true]],
  },
  {
    id: 'KI', iso3: 'KIR', name: 'Kiribati', nameEn: 'Kiribati', flag: '🇰🇮',
    currency: 'AUD', currencyDecimals: 2, dialCode: '+686', timezone: 'Pacific/Tarawa',
    defaultLocale: 'en', languages: ['en', 'gil'],
    mapCenterLat: 1.3290, mapCenterLng: 172.9790, mapLatitudeDelta: 0.2, mapLongitudeDelta: 0.2,
    paymentProviders: ['CARD'],
    cities: [['Tarawa-Sud', 1.3290, 172.9790, true]],
  },
  {
    id: 'PW', iso3: 'PLW', name: 'Palaos', nameEn: 'Palau', flag: '🇵🇼',
    currency: 'USD', currencyDecimals: 2, dialCode: '+680', timezone: 'Pacific/Palau',
    defaultLocale: 'en', languages: ['en', 'pau'],
    mapCenterLat: 7.3419, mapCenterLng: 134.4792, mapLatitudeDelta: 0.3, mapLongitudeDelta: 0.3,
    paymentProviders: ['CARD'],
    cities: [['Koror', 7.3419, 134.4792], ['Ngerulmud', 7.5006, 134.6242, true]],
  },
  {
    id: 'FM', iso3: 'FSM', name: 'Micronésie', nameEn: 'Micronesia', flag: '🇫🇲',
    currency: 'USD', currencyDecimals: 2, dialCode: '+691', timezone: 'Pacific/Pohnpei',
    defaultLocale: 'en', languages: ['en'],
    mapCenterLat: 6.9248, mapCenterLng: 158.1610,
    paymentProviders: ['CARD'],
    cities: [['Palikir', 6.9248, 158.1610, true], ['Kolonia', 6.9639, 158.2081], ['Weno', 7.4500, 151.8500]],
  },
  {
    id: 'MH', iso3: 'MHL', name: 'Îles Marshall', nameEn: 'Marshall Islands', flag: '🇲🇭',
    currency: 'USD', currencyDecimals: 2, dialCode: '+692', timezone: 'Pacific/Majuro',
    defaultLocale: 'en', languages: ['en', 'mh'],
    mapCenterLat: 7.0897, mapCenterLng: 171.3803, mapLatitudeDelta: 0.15, mapLongitudeDelta: 0.3,
    paymentProviders: ['CARD'],
    cities: [['Majuro', 7.0897, 171.3803, true], ['Ebeye', 8.7800, 167.7378]],
  },
  {
    id: 'WS', iso3: 'WSM', name: 'Samoa', nameEn: 'Samoa', flag: '🇼🇸',
    currency: 'WST', currencyDecimals: 2, dialCode: '+685', timezone: 'Pacific/Apia',
    defaultLocale: 'en', languages: ['sm', 'en'],
    mapCenterLat: -13.8333, mapCenterLng: -171.7667,
    paymentProviders: ['CARD'],
    cities: [['Apia', -13.8333, -171.7667, true], ['Salelologa', -13.7333, -172.2167]],
  },
  {
    id: 'TO', iso3: 'TON', name: 'Tonga', nameEn: 'Tonga', flag: '🇹🇴',
    currency: 'TOP', currencyDecimals: 2, dialCode: '+676', timezone: 'Pacific/Tongatapu',
    defaultLocale: 'en', languages: ['to', 'en'],
    mapCenterLat: -21.1394, mapCenterLng: -175.2049,
    paymentProviders: ['CARD'],
    cities: [["Nuku'alofa", -21.1394, -175.2049, true], ['Neiafu', -18.6500, -173.9833]],
  },
  {
    id: 'SB', iso3: 'SLB', name: 'Îles Salomon', nameEn: 'Solomon Islands', flag: '🇸🇧',
    currency: 'SBD', currencyDecimals: 2, dialCode: '+677', timezone: 'Pacific/Guadalcanal',
    defaultLocale: 'en', languages: ['en'],
    mapCenterLat: -9.4456, mapCenterLng: 159.9729,
    paymentProviders: ['CARD'],
    cities: [['Honiara', -9.4456, 159.9729, true], ['Auki', -8.7676, 160.7034], ['Gizo', -8.1030, 156.8419]],
  },
  {
    id: 'VU', iso3: 'VUT', name: 'Vanuatu', nameEn: 'Vanuatu', flag: '🇻🇺',
    currency: 'VUV', currencyDecimals: 0, dialCode: '+678', timezone: 'Pacific/Efate',
    defaultLocale: 'en', languages: ['bi', 'en', 'fr'],
    mapCenterLat: -17.7333, mapCenterLng: 168.3273,
    paymentProviders: ['CARD'],
    cities: [['Port-Vila', -17.7333, 168.3273, true], ['Luganville', -15.5333, 167.1667]],
  },
  {
    id: 'ET', iso3: 'ETH', name: 'Éthiopie', nameEn: 'Ethiopia', flag: '🇪🇹',
    currency: 'ETB', currencyDecimals: 2, dialCode: '+251', timezone: 'Africa/Addis_Ababa',
    defaultLocale: 'en', languages: ['am', 'en'],
    mapCenterLat: 9.0300, mapCenterLng: 38.7400,
    paymentProviders: ['TELEBIRR', 'MPESA'],
    cities: [['Addis-Abeba', 9.0300, 38.7400, true], ['Dire Dawa', 9.6009, 41.8501], ['Bahir Dar', 11.5742, 37.3614], ['Mekele', 13.4967, 39.4753]],
  },
  {
    id: 'SY', iso3: 'SYR', name: 'Syrie', nameEn: 'Syria', flag: '🇸🇾',
    currency: 'SYP', currencyDecimals: 2, dialCode: '+963', timezone: 'Asia/Damascus',
    defaultLocale: 'ar', languages: ['ar'],
    mapCenterLat: 33.5138, mapCenterLng: 36.2765,
    paymentProviders: ['SYRIATEL_CASH', 'MTN_CASH'],
    cities: [['Damas', 33.5138, 36.2765, true], ['Alep', 36.2021, 37.1343], ['Homs', 34.7324, 36.7137], ['Lattaquié', 35.5317, 35.7915]],
  },
];

// Catalogue des services. GENERIC = ouvert dans tous les pays ;
// SPECIALIZED = uniquement dans les pays listés (`countries`).
const SERVICES = [
  { id: 'DEPLACEMENTS', name: 'Déplacements (course)', category: 'GENERIC', uiType: 'BUS', purpose: null, sortOrder: 10 },
  { id: 'TAXI', name: 'Taxi', category: 'GENERIC', uiType: 'VOITURE', purpose: 'Course en taxi', sortOrder: 20 },
  { id: 'LOCATION', name: 'Location', category: 'GENERIC', uiType: 'VOITURE', purpose: 'Location de véhicule', sortOrder: 30 },
  { id: 'LIVRAISON', name: 'Livraison — Raha Express', category: 'GENERIC', uiType: 'CAMION', purpose: 'Livraison de colis', sortOrder: 40 },
  { id: 'TRANSFERT', name: 'Transfert aéroport', category: 'GENERIC', uiType: 'VOITURE', purpose: 'Transfert aéroport', sortOrder: 50 },
  { id: 'ELEGANCE', name: 'Élégance', category: 'SPECIALIZED', uiType: 'VOITURE', purpose: 'Voyage professionnel', sortOrder: 60, countries: ['KM'] },
  { id: 'NOCES', name: 'Noces', category: 'SPECIALIZED', uiType: 'VOITURE', purpose: 'Mariage / cérémonie', sortOrder: 70, countries: ['KM'] },
  { id: 'COURSES', name: 'Courses — Raha Market', category: 'SPECIALIZED', uiType: 'VOITURE', purpose: 'Course en ville', sortOrder: 80, countries: ['KM'] },
  { id: 'VOYAGE', name: 'Voyage', category: 'SPECIALIZED', uiType: 'BUS', purpose: null, sortOrder: 90, countries: ['KM'] },
  { id: 'VOYAGO', name: 'VoyaGO', category: 'SPECIALIZED', uiType: 'BUS', purpose: null, sortOrder: 100, countries: ['KM'] },
  { id: 'MWANA', name: 'Raha Mwana', category: 'SPECIALIZED', uiType: 'VOITURE', purpose: 'Accompagnement scolaire', sortOrder: 110, countries: ['KM'] },
  { id: 'EXCURSIONS', name: 'Excursions', category: 'SPECIALIZED', uiType: 'MAP', purpose: null, sortOrder: 120, countries: ['KM'] },
];

// Pays complet = configuration commune + spécificités du pays.
function buildCountries() {
  return COUNTRIES.map(({ cities, ...c }) => ({
    country: { ...COMMON, ...c },
    cities: cities.map(([name, lat, lng, isCapital], i) => ({
      name, lat, lng, isCapital: !!isCapital, sortOrder: i,
    })),
  }));
}

// Liste des pays où un service est activé.
function serviceCountryIds(service) {
  if (service.category === 'GENERIC') return COUNTRIES.map((c) => c.id);
  return service.countries || [];
}

module.exports = {
  COUNTRIES, SERVICES, COMMON,
  DEFAULT_DRIVER_DOCUMENTS, EUROPE_DRIVER_DOCUMENTS,
  buildCountries, serviceCountryIds,
  DEFAULT_COUNTRY_ID: 'KM',
};
