async function fetchAnimeData(animeName) {
    const query = `
    query ($search: String) {
      Media(search: $search, type: ANIME) {
        title { romaji english native }
        nextAiringEpisode { episode timeUntilAiring }
      }
    }
  `;

    const response = await fetch("https://graphql.anilist.co", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, variables: { search: animeName } }),
    });

    return await response.json();
}