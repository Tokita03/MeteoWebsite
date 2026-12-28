const $ = id => document.getElementById(id);

// Codes météo WMO renvoyés par Open-Meteo
const CODES = {0:"☀️ Ciel dégagé",1:"🌤️ Plutôt dégagé",2:"⛅ Partiellement nuageux",3:"☁️ Couvert",45:"🌫️ Brouillard",48:"🌫️ Brouillard givrant",51:"🌦️ Bruine légère",53:"🌦️ Bruine",55:"🌧️ Bruine dense",56:"🌧️ Bruine verglaçante",57:"🌧️ Bruine verglaçante",61:"🌦️ Pluie faible",63:"🌧️ Pluie",65:"🌧️ Forte pluie",66:"🌧️ Pluie verglaçante",67:"🌧️ Pluie verglaçante",71:"🌨️ Neige faible",73:"🌨️ Neige",75:"❄️ Forte neige",77:"❄️ Grains de neige",80:"🌦️ Averses",81:"🌧️ Averses",82:"⛈️ Fortes averses",85:"🌨️ Averses de neige",86:"🌨️ Averses de neige",95:"⛈️ Orage",96:"⛈️ Orage et grêle",99:"⛈️ Orage et grêle"};

// Monument emblématique par pays (code ISO)
const PAYS = {FR:"Tour Eiffel",IT:"Colisée Rome",GB:"Big Ben",US:"Statue de la Liberté",ES:"Sagrada Família",DE:"Porte de Brandebourg",EG:"Pyramides de Gizeh",IN:"Taj Mahal",CN:"Grande Muraille de Chine",JP:"Mont Fuji",BR:"Christ Rédempteur Rio",GR:"Parthénon",PE:"Machu Picchu",MA:"Mosquée Hassan II",DZ:"Mémorial du Martyr Alger",TN:"Amphithéâtre d'El Jem",SN:"Monument de la Renaissance africaine",CI:"Basilique Notre-Dame de la Paix de Yamoussoukro",RU:"Place Rouge",TR:"Sainte-Sophie Istanbul",AE:"Burj Khalifa",AU:"Opéra de Sydney",CA:"Tour CN",MX:"Chichén Itzá",BE:"Atomium",PT:"Tour de Belém",CH:"Cervin"};

let demande = 0; // ignore les réponses d'une recherche précédente

async function json(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error("Service indisponible, réessayez");
  return r.json();
}
const statut = t => $("statut").textContent = t;
const propre = t => String(t ?? "").replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);

async function chercherVille(e) {
  e.preventDefault();
  const q = $("cityInput").value.trim();
  if (!q) return;
  const id = ++demande;
  statut("Recherche…");
  try {
    const d = await json(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=1&language=fr`);
    const v = d.results?.[0];
    if (!v) throw new Error("Lieu non trouvé, vérifiez l'orthographe");
    await afficher(id, {
      lat: v.latitude, lon: v.longitude, nom: v.name,
      region: [v.admin1, v.country].filter(Boolean).join(", "),
      pays: v.country_code, estPays: v.feature_code?.startsWith("PCL")
    });
  } catch (err) { if (id === demande) statut("❌ " + err.message); }
}

function localiser() {
  const id = ++demande;
  if (!navigator.geolocation) return statut("GPS non disponible : recherchez une ville.");
  statut("Localisation en cours…");
  navigator.geolocation.getCurrentPosition(async ({ coords }) => {
    const { latitude: lat, longitude: lon } = coords;
    let g = {};
    try {
      g = await json(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=fr`);
    } catch {} // sans nom de ville, la météo reste affichable
    try {
      await afficher(id, {
        lat, lon, nom: g.city || g.locality || "Ma position",
        region: [g.principalSubdivision, g.countryName].filter(Boolean).join(", "),
        pays: g.countryCode
      });
    } catch (err) { if (id === demande) statut("❌ " + err.message); }
  }, () => { if (id === demande) statut("Position refusée ou introuvable : autorisez la localisation ou recherchez une ville."); },
  { timeout: 10000, maximumAge: 300000 });
}

async function afficher(id, lieu) {
  const d = await json(`https://api.open-meteo.com/v1/forecast?latitude=${lieu.lat}&longitude=${lieu.lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,pressure_msl,wind_speed_10m,wind_direction_10m,uv_index&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max&timezone=auto&forecast_days=7`);
  if (id !== demande) return;
  const c = d.current, j = d.daily, t = Math.round;
  const vent = ["Nord","Nord-Est","Est","Sud-Est","Sud","Sud-Ouest","Ouest","Nord-Ouest"][t(c.wind_direction_10m / 45) % 8];
  const uv = t(c.uv_index);
  const niveau = uv < 3 ? "Faible" : uv < 6 ? "Modéré" : uv < 8 ? "Élevé" : uv < 11 ? "Très élevé" : "Extrême";
  const tuile = (titre, valeur, detail = "") => `<div class="carte">${titre}<b>${valeur}</b>${detail}</div>`;

  $("weatherResult").innerHTML = `
    <section class="carte">
      <h2>${propre(lieu.nom)}</h2>
      <p>${propre(lieu.region)}<br><small>${(+lieu.lat).toFixed(2)}°, ${(+lieu.lon).toFixed(2)}° (altitude ${t(d.elevation)} m)</small></p>
      <div class="temp">${t(c.temperature_2m)}°</div>
      <p>${CODES[c.weather_code] || ""}</p>
      <p>Max ${t(j.temperature_2m_max[0])}°, min ${t(j.temperature_2m_min[0])}°</p>
    </section>
    <section class="grille">
      ${tuile("🌡️ Ressentie", t(c.apparent_temperature) + " °C")}
      ${tuile("💧 Humidité", c.relative_humidity_2m + " %")}
      ${tuile("🔆 Indice UV", uv, `${niveau} (max du jour : ${t(j.uv_index_max[0])})`)}
      ${tuile("💨 Vent", t(c.wind_speed_10m) + " km/h", "Vient du : " + vent)}
      ${tuile("🧭 Pression", t(c.pressure_msl) + " hPa")}
      ${tuile("🌅 Lever du soleil", j.sunrise[0].slice(11), "Coucher : " + j.sunset[0].slice(11))}
    </section>
    <section class="carte">
      <h2>Sur 7 jours</h2>
      ${j.time.map((date, i) => `<div class="jour">
        <span>${new Date(date + "T12:00").toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" })}</span>
        <span title="${CODES[j.weather_code[i]] || ""}">${(CODES[j.weather_code[i]] || "").split(" ")[0]}</span>
        <span>${t(j.temperature_2m_min[i])}° / ${t(j.temperature_2m_max[i])}°</span></div>`).join("")}
    </section>`;
  statut("");
  changerFond(id, lieu);
}

// Image d'un article Wikipédia
async function photoWiki(titre) {
  const d = await json(`https://fr.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrsearch=${encodeURIComponent(titre)}&gsrlimit=1&prop=pageimages&piprop=thumbnail&pithumbsize=1280`);
  const p = Object.values(d.query?.pages || {})[0];
  return p?.thumbnail && { url: p.thumbnail.source, nom: p.title };
}

// Lieu classé le plus célèbre (nombre de pages Wikipédia) à moins de 10 km
async function monumentProche(lat, lon) {
  const q = `SELECT ?nom ?img WHERE {
    SERVICE wikibase:around { ?m wdt:P625 ?c.
      bd:serviceParam wikibase:center "Point(${lon} ${lat})"^^geo:wktLiteral; wikibase:radius "10". }
    ?m wdt:P1435 []; wdt:P18 ?img; wikibase:sitelinks ?n; rdfs:label ?nom.
    FILTER(LANG(?nom) = "fr")
  } ORDER BY DESC(?n) LIMIT 1`;
  const d = await json(`https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(q)}`);
  const r = d.results.bindings[0];
  return r && { url: r.img.value.replace("http:", "https:") + "?width=1280", nom: r.nom.value };
}

async function changerFond(id, lieu) {
  document.body.style.removeProperty("--photo");
  document.body.classList.remove("avec-photo");
  $("credit").textContent = "";
  const national = PAYS[lieu.pays];
  const essais = [
    () => lieu.estPays ? national && photoWiki(national) : monumentProche(lieu.lat, lieu.lon),
    () => national && photoWiki(national),
    () => photoWiki(lieu.nom)
  ];
  for (const essai of essais) {
    try {
      const photo = await essai();
      if (id !== demande) return;
      if (!photo) continue;
      document.body.style.setProperty("--photo", `url("${encodeURI(decodeURI(photo.url))}")`);
      document.body.classList.add("avec-photo");
      $("credit").textContent = `Photo : ${photo.nom} (Wikimedia)`;
      return;
    } catch {} // on passe à la solution suivante
  }
}

$("recherche").addEventListener("submit", chercherVille);
$("gps").addEventListener("click", localiser);
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");
localiser();
