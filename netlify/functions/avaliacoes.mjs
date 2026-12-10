// Busca a nota, o total e as avaliações mais recentes do Perfil da Empresa no Google
// (Places API New) e devolve em /api/avaliacoes. O site usa isso para atualizar sozinho
// o número de avaliações e incluir avaliações novas no carrossel.
//
// Precisa da variável de ambiente GOOGLE_PLACES_API_KEY no Netlify
// (Project configuration > Environment variables). Sem ela, o site mostra os valores fixos.
// A resposta fica guardada no cache do Netlify por 2 horas, então o Google é consultado
// no máximo cerca de 12 vezes por dia, dentro da cota gratuita mensal.

const PLACE_ID = process.env.GOOGLE_PLACE_ID || "ChIJMaq87z4WpwcRqdRPpCoggvk";

export default async () => {
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key) return json({ erro: "sem-chave" }, 503, "no-store");

  try {
    const r = await fetch(
      `https://places.googleapis.com/v1/places/${PLACE_ID}?languageCode=pt-BR`,
      {
        headers: {
          "X-Goog-Api-Key": key,
          "X-Goog-FieldMask": "rating,userRatingCount,reviews",
        },
      }
    );
    if (!r.ok) return json({ erro: "google-" + r.status }, 502, "no-store");
    const d = await r.json();

    const avaliacoes = (d.reviews || [])
      .map((v) => ({
        nome: v.authorAttribution?.displayName || "",
        nota: v.rating || 0,
        texto: (v.originalText?.text || v.text?.text || "").trim(),
        data: v.publishTime || "",
      }))
      .filter((v) => v.nome && v.texto && v.nota >= 4);

    return json(
      {
        nota: d.rating || null,
        total: d.userRatingCount || null,
        avaliacoes,
        atualizado: new Date().toISOString(),
      },
      200,
      "public, durable, s-maxage=7200, stale-while-revalidate=600"
    );
  } catch (e) {
    return json({ erro: "falha" }, 502, "no-store");
  }
};

function json(obj, status, cdn) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=0, must-revalidate",
      "Netlify-CDN-Cache-Control": cdn,
    },
  });
}

export const config = { path: "/api/avaliacoes" };
