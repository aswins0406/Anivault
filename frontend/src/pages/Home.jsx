import {
  useState,
  useEffect,
  useRef,
  useLayoutEffect,
  useCallback,
} from "react";

import { Link, useLocation } from "react-router-dom";

import AnimeCard from "../components/AnimeCard";

import {
  getTopAnime,
  getTrendingAnime,
  searchAnime,
} from "../services/animeApi";

import { getWatchlist } from "../services/watchlist";
import { getCompletedAnime } from "../services/completed";

import useScrollRestore from "../Hooks/useScrollRestore";

const homeCache = new Map();

function Home() {
  const location = useLocation();
  const [cached] = useState(() => homeCache.get(location.key));
  const loadedPage = useRef(cached?.page ?? 0);
  const [loadedSearch, setLoadedSearch] = useState(() => cached?.searchReady ? `${cached.search.trim()}|${cached.searchPage}` : null);
  const [pageLoading, setPageLoading] = useState(!cached?.page);
  const [trendingReady, setTrendingReady] = useState(cached?.trendingReady ?? false);
  // =========================
  // STATES
  // =========================

  const [animeList, setAnimeList] = useState(cached?.animeList ?? []);
  const [trendingAnime, setTrendingAnime] = useState(cached?.trendingAnime ?? []);

  const [loading, setLoading] = useState(!cached?.page);

  // =========================
  // NORMAL HOME PAGINATION
  // =========================

  const [page, setPage] = useState(cached?.page || 1);
  const [hasMore, setHasMore] = useState(cached?.hasMore ?? true);

  // =========================
  // SEARCH
  // =========================

  const [search, setSearch] = useState(cached?.search ?? "");
  const [searchResults, setSearchResults] = useState(cached?.searchResults ?? []);

  const [searchLoading, setSearchLoading] =
    useState(Boolean(cached?.search?.trim() && !cached?.searchReady));

  const [searchPage, setSearchPage] =
    useState(cached?.searchPage ?? 1);

  const [searchHasNext, setSearchHasNext] =
    useState(cached?.searchHasNext ?? false);

  // =========================
  // FILTER / SORT
  // =========================

  const [selectedGenre, setSelectedGenre] =
    useState(cached?.selectedGenre ?? "All");

  const [sortBy] =
    useState(cached?.sortBy ?? "default");

  // =========================
  // DASHBOARD
  // =========================

  const [watchlistCount] =
    useState(() => getWatchlist().length);

  const [completedCount] =
    useState(() => getCompletedAnime().length);

  // =========================
  // REFS
  // =========================

  const observer = useRef(null);
  const pendingSearchScroll = useRef(false);



  // =========================
  // LOAD TOP ANIME
  // =========================

  useEffect(() => {
    if (loadedPage.current === page) return;
    let active = true;
    getTopAnime(page).then((response) => {
      if (!active) return;
      const items = response?.data || [];

      setAnimeList(prev => page === 1 ? items : [...new Map([...prev, ...items].map(anime => [anime.mal_id, anime])).values()]);
      setHasMore(response?.pagination?.has_next_page ?? false);
      loadedPage.current = page;
    }).catch(error => {
      if (active) {
        console.error("Top Anime Error:", error);
        setHasMore(false);
      }
    }).finally(() => {
      if (active) {
        setLoading(false);
        setPageLoading(false);
      }
    });
    return () => { active = false; };
  }, [page]);

  useEffect(() => {
    if (trendingReady) return;
    let active = true;
    getTrendingAnime().then(response => {
      if (active) setTrendingAnime(response?.data?.slice(0, 6) || []);
    }).catch(error => console.error("Trending Error:", error)).finally(() => {
      if (active) setTrendingReady(true);
    });
    return () => { active = false; };
  }, [trendingReady]);

  const query = search.trim();
  const searchKey = `${query}|${searchPage}`;

  useEffect(() => {
    if (!query || loadedSearch === searchKey) return;
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const response = await searchAnime(query, searchPage);
        if (!active) return;
        setSearchResults(response?.data || []);
        setSearchHasNext(response?.pagination?.has_next_page ?? false);
      } catch (error) {
        if (active) {
          console.error("Search Error:", error);
          setSearchResults([]);
          setSearchHasNext(false);
        }
      } finally {
        if (active) {
          setLoadedSearch(searchKey);
          setSearchLoading(false);
        }
      }
    }, searchPage === 1 ? 700 : 0);
    return () => { active = false; clearTimeout(timer); };
  }, [query, searchPage, searchKey, loadedSearch]);

  const searchReady = !query || loadedSearch === searchKey;
  useLayoutEffect(() => {
    homeCache.set(location.key, {
      animeList, trendingAnime, trendingReady, page: loadedPage.current,
      hasMore, search, searchResults, searchPage, searchHasNext,
      selectedGenre, sortBy, searchReady
    });
    if (homeCache.size > 20) homeCache.delete(homeCache.keys().next().value);
  });

  useScrollRestore(!loading && trendingReady && !searchLoading && searchReady);

  useLayoutEffect(() => {
    if (!pendingSearchScroll.current) return;
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    if (!searchLoading && searchReady) pendingSearchScroll.current = false;
  }, [search, searchPage, searchLoading, searchReady]);

  function handleSearchChange(value) {
    const nextQuery = value.trim();
    const nextKey = `${nextQuery}|1`;
    pendingSearchScroll.current = Boolean(nextQuery);
    if (!nextQuery) {
      setSearchResults([]);
      setSearchHasNext(false);
      setLoadedSearch(null);
      setSearchLoading(false);
    } else {
      setSearchLoading(loadedSearch !== nextKey);
    }
    setSearch(value);
    setSearchPage(1);
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }

  // =========================
  // GENRE FILTER
  // =========================

  const filteredAnime =
    animeList.filter((anime) => {

      const matchesGenre =
        selectedGenre === "All" ||
        anime.genres?.some(
          (genre) =>
            genre.name ===
            selectedGenre
        );

      return matchesGenre;

    });


  // =========================
  // WHICH ANIME TO DISPLAY
  // =========================

  const isSearching =
    search.trim().length > 0;


  let displayAnime =
    isSearching
      ? searchResults
      : filteredAnime;


  // =========================
  // SORT
  // =========================

  displayAnime = [
    ...displayAnime,
  ];


  switch (sortBy) {

    case "rating":

      displayAnime.sort(
        (a, b) =>
          (b.score || 0) -
          (a.score || 0)
      );

      break;


    case "rating-low":

      displayAnime.sort(
        (a, b) =>
          (a.score || 0) -
          (b.score || 0)
      );

      break;


    case "az":

      displayAnime.sort(
        (a, b) =>
          (a.title || "")
            .localeCompare(
              b.title || ""
            )
      );

      break;


    case "za":

      displayAnime.sort(
        (a, b) =>
          (b.title || "")
            .localeCompare(
              a.title || ""
            )
      );

      break;


    default:
      break;

  }


  // =========================
  // TOP RATED
  // =========================

  const topRatedAnime =
    [...animeList]
      .filter(
        (anime) =>
          anime.score
      )
      .sort(
        (a, b) =>
          (b.score || 0) -
          (a.score || 0)
      )
      .slice(0, 6);


  // =========================
  // INFINITE SCROLL
  // =========================

  const lastAnimeRef = useCallback((node) => {
    observer.current?.disconnect();
    if (!node || loading || pageLoading || isSearching || !hasMore || loadedPage.current !== page) return;
    observer.current = new IntersectionObserver(entries => {
      if (entries[0]?.isIntersecting) {
        observer.current?.disconnect();
        setPageLoading(true);
        setPage(prev => prev + 1);
      }
    });
    observer.current.observe(node);
  }, [loading, pageLoading, isSearching, hasMore, page]);

  // =========================
  // SEARCH PREVIOUS
  // =========================

  function handlePreviousSearchPage() {

    if (
      searchPage <= 1 ||
      searchLoading
    ) {
      return;
    }

    pendingSearchScroll.current = true;
    setSearchLoading(true);
    setSearchPage(
      (prev) =>
        prev - 1
    );

  }


  // =========================
  // SEARCH NEXT
  // =========================

  function handleNextSearchPage() {

    if (
      !searchHasNext ||
      searchLoading
    ) {
      return;
    }

    pendingSearchScroll.current = true;
    setSearchLoading(true);
    setSearchPage(
      (prev) =>
        prev + 1
    );

  }

// =========================
// EXPLORE BUTTON
// =========================

function handleExplore() {
  const searchInput =
    document.getElementById("anime-search");

  if (!searchInput) {
    return;
  }

  searchInput.scrollIntoView({
    behavior: "smooth",
    block: "center",
  });

  setTimeout(() => {
    searchInput.focus();
  }, 500);
}
  // =========================
  // LOADING
  // =========================

  if (loading) {

    return (
      <div className="min-h-screen flex items-center justify-center bg-black text-white text-2xl">

        Loading...

      </div>
    );

  }


  // =========================
  // UI
  // =========================

  return (

    <div className="min-h-screen bg-black text-white">

      {/* =========================
          HERO SECTION
      ========================= */}

      {!isSearching && (

        <section className="bg-gradient-to-b from-gray-900 via-black to-black py-24 px-6">

          <div className="max-w-6xl mx-auto text-center">

            <p className="text-blue-500 font-semibold text-lg tracking-widest">

              DISCOVER • TRACK • EXPLORE
            </p>


            <h1 className="text-5xl md:text-7xl font-extrabold mt-6">
  Discover Anime with
  <span className="text-blue-500">
    {" "}AniVault
  </span>
</h1>


           <p className="text-gray-400 text-lg mt-8 max-w-3xl mx-auto">
  AniVault is your anime discovery and tracking platform.
  Explore trending and top-rated anime, discover new
  recommendations, create your personal anime watchlist,
  and track your episode progress and watch time.
</p>


            <div className="flex justify-center gap-5 mt-10 flex-wrap">

              <button
  onClick={handleExplore}
  className="bg-blue-600 hover:bg-blue-700 px-8 py-4 rounded-xl font-bold transition"
>
  🔥 Explore Anime
</button>


              <Link
                to="/watchlist"
                className="border border-blue-500 text-blue-400 hover:bg-blue-600 hover:text-white px-8 py-4 rounded-xl font-bold transition"
              >

                ❤️ My Watchlist

              </Link>

            </div>

          </div>

        </section>

      )}

      {/* ABOUT ANIVAULT */}

      {!isSearching && (
        <section
          id="about"
          className="max-w-6xl mx-auto px-6 mt-12 text-center"
        >
          <h2 className="text-3xl md:text-4xl font-bold text-white">
            About <span className="text-blue-500">AniVault</span>
          </h2>

          <p className="text-gray-400 text-base md:text-lg leading-8 mt-6 max-w-4xl mx-auto">
            AniVault is an anime discovery and watchlist tracking
            platform designed for anime fans. Discover trending
            anime, explore top-rated titles, browse different
            genres, and find your next favorite anime.
            Manage your personal watchlist, track watched episodes,
            record watch time, and organize your completed anime
            in one place.
          </p>
        </section>
      )}


      {/* =========================
          DASHBOARD
      ========================= */}

      {!isSearching && (

        <section className="max-w-6xl mx-auto px-6 mt-12">

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

            <div className="bg-gray-900 rounded-2xl p-6 text-center border border-pink-500">

             <div className="text-4xl" aria-hidden="true">
  ❤️
</div>

<p className="text-3xl font-bold mt-3">
  {watchlistCount}
</p>

              <p className="text-gray-400 mt-2">

                Watchlist

              </p>

            </div>


            <div className="bg-gray-900 rounded-2xl p-6 text-center border border-green-500">

              <div className="text-4xl" aria-hidden="true">
  ✅
</div>

<p className="text-3xl font-bold mt-3">
  {completedCount}
</p>

              <p className="text-gray-400 mt-2">

                Completed

              </p>

            </div>

          </div>

        </section>

      )}


      {/* =========================
          TRENDING
      ========================= */}

      {!isSearching && (

        <section
          id="trending"
          className="max-w-7xl mx-auto px-6 mt-16"
        >

          <h2 className="text-4xl font-bold mb-8">

            🔥 Trending Anime

          </h2>


          <div className="flex flex-wrap justify-center gap-8">

            {trendingAnime.map(
              (anime) => (

                <AnimeCard
                  key={anime.mal_id}
                  id={anime.mal_id}
                  title={anime.title}
                  rating={anime.score}
                  genre={
                    anime.genres?.[0]
                      ?.name ||
                    "Unknown"
                  }
                  image={
                    anime.images?.jpg
                      ?.image_url
                  }
                />

              )
            )}

          </div>

        </section>

      )}


      {/* =========================
          TOP RATED
      ========================= */}

      {!isSearching && (

        <section
          id="top-rated"
          className="max-w-7xl mx-auto px-6 mt-20"
        >

          <h2 className="text-4xl font-bold mb-8">

            ⭐ Top Rated Anime

          </h2>


          <div className="flex flex-wrap justify-center gap-8">

            {topRatedAnime.map(
              (anime) => (

                <AnimeCard
                  key={anime.mal_id}
                  id={anime.mal_id}
                  title={anime.title}
                  rating={anime.score}
                  genre={
                    anime.genres?.[0]
                      ?.name ||
                    "Unknown"
                  }
                  image={
                    anime.images?.jpg
                      ?.image_url
                  }
                />

              )
            )}

          </div>

        </section>

      )}


      {/* =========================
          SEARCH
      ========================= */}

      <div
        className={`flex justify-center px-6 ${
          isSearching
            ? "pt-16"
            : "mt-16"
        }`}
      >

        <div className="relative w-full max-w-xl">
          <input
            id="anime-search"
            type="text"
            aria-label="Search anime by title"
            placeholder="🔍 Search Anime..."
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
            className="w-full pl-5 pr-14 py-4 rounded-xl bg-gray-900 border border-gray-700 outline-none focus:border-blue-500"
          />
          {search && (
            <button
              type="button"
              aria-label="Clear search"
             onClick={() => {
  handleSearchChange("");
  requestAnimationFrame(() => {
    document.getElementById("anime-search")?.scrollIntoView({
      behavior: "instant",
      block: "center",
    });
  });
}}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white text-xl"
            >
              ✕
            </button>
          )}
        </div>

      </div>


      {/* =========================
          GENRES
      ========================= */}

      {!isSearching && (

        <div
          id="genres"
          className="flex flex-wrap justify-center gap-4 mt-8 px-6"
        >

          {[
            "All",
            "Action",
            "Adventure",
            "Comedy",
            "Fantasy",
          ].map(
            (genre) => (

              <button
                key={genre}
                onClick={() =>
                  setSelectedGenre(
                    genre
                  )
                }
                className={`px-5 py-2 rounded-xl transition ${
                  selectedGenre ===
                  genre
                    ? "bg-blue-600"
                    : "bg-gray-800 hover:bg-gray-700"
                }`}
              >

                {genre}

              </button>

            )
          )}

        </div>

      )}


      {/* =========================
          SEARCH LOADING
      ========================= */}

      {isSearching &&
        searchLoading && (

          <div className="text-center py-16">

            <p className="text-gray-400 text-lg">

              Searching for "{search}"...

            </p>

          </div>

        )}


      {/* =========================
          SEARCH RESULT TITLE
      ========================= */}

      {isSearching &&
        !searchLoading &&
        searchResults.length > 0 && (

          <h2 className="text-3xl font-bold text-center mt-12">

            🔎 Results for "{search}"

          </h2>

        )}


      {/* =========================
          ANIME LIST
      ========================= */}

      <section
        id="anime-list"
        className="max-w-7xl mx-auto px-6 py-16"
      >
{!isSearching && (
  <h2 className="text-4xl font-bold mb-8">
    Explore Anime
  </h2>
)}
        {/* =========================
            NO RESULTS
        ========================= */}

        {!searchLoading &&
          displayAnime.length ===
            0 && (

            <div className="text-center">

              <h2 className="text-4xl font-bold">

                😔 No Anime Found

              </h2>

              <p className="text-gray-400 mt-4">

                {isSearching
                  ? `No results found for "${search}".`
                  : "Try another genre."}

              </p>

            </div>

          )}


        {/* =========================
            CARDS
        ========================= */}

        {!searchLoading &&
          displayAnime.length >
            0 && (

            <div className="flex flex-wrap justify-center gap-8">

              {displayAnime.map(
                (anime, index) => {

                  const isLast =
                    !isSearching &&
                    index ===
                      displayAnime.length -
                        1;


                  if (isLast) {

                    return (

                      <div
                        key={
                          anime.mal_id
                        }
                        ref={
                          lastAnimeRef
                        }
                      >

                        <AnimeCard
                          id={
                            anime.mal_id
                          }
                          title={
                            anime.title
                          }
                          rating={
                            anime.score
                          }
                          genre={
                            anime.genres?.[0]
                              ?.name ||
                            "Unknown"
                          }
                          image={
                            anime.images?.jpg
                              ?.image_url
                          }
                        />

                      </div>

                    );

                  }


                  return (

                    <AnimeCard
                      key={
                        anime.mal_id
                      }
                      id={
                        anime.mal_id
                      }
                      title={
                        anime.title
                      }
                      rating={
                        anime.score
                      }
                      genre={
                        anime.genres?.[0]
                          ?.name ||
                        "Unknown"
                      }
                      image={
                        anime.images?.jpg
                          ?.image_url
                      }
                    />

                  );

                }
              )}

            </div>

          )}


        {/* =========================
            SEARCH PAGINATION
        ========================= */}

        {isSearching &&
          !searchLoading &&
          searchResults.length >
            0 && (

            <div className="flex justify-center items-center gap-6 mt-12">

              <button
                onClick={
                  handlePreviousSearchPage
                }
                disabled={
                  searchPage === 1 ||
                  searchLoading
                }
                className={`px-6 py-3 rounded-xl font-semibold transition ${
                  searchPage === 1 ||
                  searchLoading
                    ? "bg-gray-800 text-gray-500 cursor-not-allowed"
                    : "bg-blue-600 hover:bg-blue-700 text-white"
                }`}
              >

                ⬅️ Previous

              </button>


              <div className="bg-gray-900 px-6 py-3 rounded-xl font-bold">

                Page {searchPage}

              </div>


              <button
                onClick={
                  handleNextSearchPage
                }
                disabled={
                  !searchHasNext ||
                  searchLoading
                }
                className={`px-6 py-3 rounded-xl font-semibold transition ${
                  !searchHasNext ||
                  searchLoading
                    ? "bg-gray-800 text-gray-500 cursor-not-allowed"
                    : "bg-blue-600 hover:bg-blue-700 text-white"
                }`}
              >

                Next ➡️

              </button>

            </div>

          )}

      </section>

    </div>

  );
}

export default Home;