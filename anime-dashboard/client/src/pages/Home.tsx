import { useEffect, useState, useCallback, useRef } from "react";
import { Input } from "@/components/ui/input";
import { Loader2, Search, X, Heart, Sparkles } from "lucide-react";
import { BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";

interface AnimeData {
  ID: number;
  제목: string;
  평점: number;
  인기순위: number;
  조회수: number;
  이미지URL: string;
  장르: string;
  년도: string;
  에피소드: string;
  상태: string;
  줄거리: string;
}

const ITEMS_PER_PAGE = 20;
const DEFAULT_IMAGE = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 300'%3E%3Crect fill='%23e5e7eb' width='200' height='300'/%3E%3Ctext x='50%' y='50%' text-anchor='middle' dy='.3em' fill='%239ca3af' font-size='12'%3E이미지 없음%3C/text%3E%3C/svg%3E";
const STORAGE_KEY = "anime_favorites";

const CHART_COLORS = ["#0052cc", "#ff6b6b", "#ffd93d", "#6bcf7f", "#4ecdc4", "#ff8c42", "#9d84b7", "#a8dadc"];

export default function Home() {
  const [animeData, setAnimeData] = useState<AnimeData[]>([]);
  const [loading, setLoading] = useState(true);
  const [displayedItems, setDisplayedItems] = useState<AnimeData[]>([]);
  const [displayCount, setDisplayCount] = useState(ITEMS_PER_PAGE);
  const [searchTerm, setSearchTerm] = useState("");
  const [sortBy, setSortBy] = useState("평점순");
  const [filterYear, setFilterYear] = useState("전체");
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [favorites, setFavorites] = useState<number[]>([]);
  const [activeTab, setActiveTab] = useState<"전체" | "보관함">("전체");
  const [selectedAnime, setSelectedAnime] = useState<AnimeData | null>(null);
  const observerTarget = useRef<HTMLDivElement>(null);

  // 데이터 로드
  useEffect(() => {
    const loadData = async () => {
      try {
        const response = await fetch("/anime_data.csv");
        const text = await response.text();
        const lines = text.trim().split("\n");
        
        const data: AnimeData[] = [];
        
        for (let i = 1; i < lines.length; i++) {
          const line = lines[i].trim();
          if (!line) continue;
          
          const parts: string[] = [];
          let current = "";
          let inQuotes = false;
          
          for (let j = 0; j < line.length; j++) {
            const char = line[j];
            if (char === '"') {
              inQuotes = !inQuotes;
            } else if (char === ',' && !inQuotes) {
              parts.push(current);
              current = "";
            } else {
              current += char;
            }
          }
          parts.push(current);
          
          if (parts.length >= 11) {
            try {
              const id = parseInt(parts[0]);
              const title = parts[1]?.trim() || "";
              const score = parseFloat(parts[2]) || 0;
              const popularity = parseInt(parts[3]) || 0;
              const members = parseInt(parts[4]) || 0;
              const imageUrl = parts[5]?.trim() || DEFAULT_IMAGE;
              const genres = parts[6]?.trim() || "미분류";
              const year = parts[7]?.trim() || "";
              const episodes = parts[8]?.trim() || "";
              const status = parts[9]?.trim() || "";
              const synopsis = parts[10]?.trim() || "";
              
              if (title && score > 0 && popularity > 0) {
                data.push({
                  ID: id,
                  제목: title,
                  평점: score,
                  인기순위: popularity,
                  조회수: members,
                  이미지URL: imageUrl && imageUrl.startsWith("http") ? imageUrl : DEFAULT_IMAGE,
                  장르: genres,
                  년도: year,
                  에피소드: episodes,
                  상태: status,
                  줄거리: synopsis,
                });
              }
            } catch (e) {
              console.error("파싱 오류:", e);
            }
          }
        }
        
        setAnimeData(data);
      } catch (error) {
        console.error("데이터 로드 실패:", error);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, []);

  // 즐겨찾기 로드
  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        setFavorites(JSON.parse(saved));
      } catch (e) {
        console.error("즐겨찾기 로드 실패:", e);
      }
    }
  }, []);

  // 즐겨찾기 저장
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(favorites));
  }, [favorites]);

  const toggleFavorite = (id: number) => {
    setFavorites(prev => 
      prev.includes(id) 
        ? prev.filter(fav => fav !== id)
        : [...prev, id]
    );
  };

  // 그래프 데이터 계산
  const getChartData = useCallback(() => {
    let displayData = activeTab === "보관함" 
      ? animeData.filter(anime => favorites.includes(anime.ID))
      : animeData;

    // 검색 및 필터 적용
    if (searchTerm) {
      displayData = displayData.filter(
        (anime) =>
          anime.제목.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    if (filterYear !== "전체") {
      displayData = displayData.filter((anime) => anime.년도 === filterYear);
    }

    const scoreDistribution: Record<string, number> = {};
    displayData.forEach(anime => {
      const scoreRange = Math.floor(anime.평점);
      const key = `${scoreRange}-${scoreRange + 1}`;
      scoreDistribution[key] = (scoreDistribution[key] || 0) + 1;
    });
    const scoreData = Object.entries(scoreDistribution)
      .sort((a, b) => parseFloat(a[0]) - parseFloat(b[0]))
      .map(([range, count]) => ({ range, count }))
      .slice(0, 10);

    const yearData: Record<string, number> = {};
    displayData.forEach(anime => {
      if (anime.년도) {
        yearData[anime.년도] = (yearData[anime.년도] || 0) + 1;
      }
    });
    const yearChartData = Object.entries(yearData)
      .sort((a, b) => parseInt(b[0]) - parseInt(a[0]))
      .slice(0, 10)
      .reverse()
      .map(([year, count]) => ({ year, count }));

    const genreData: Record<string, number> = {};
    displayData.forEach(anime => {
      anime.장르.split("|").forEach(genre => {
        const g = genre.trim();
        if (g) genreData[g] = (genreData[g] || 0) + 1;
      });
    });
    const topGenres = Object.entries(genreData)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([name, value]) => ({ name, value }));

    return { scoreData, yearChartData, topGenres };
  }, [animeData, favorites, activeTab, searchTerm, filterYear]);

  const chartData = getChartData();

  // 통계 정보
  const getStats = useCallback(() => {
    let displayData = activeTab === "보관함" 
      ? animeData.filter(anime => favorites.includes(anime.ID))
      : animeData;

    // 검색 및 필터 적용
    if (searchTerm) {
      displayData = displayData.filter(
        (anime) =>
          anime.제목.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    if (filterYear !== "전체") {
      displayData = displayData.filter((anime) => anime.년도 === filterYear);
    }

    const avgScore = displayData.length > 0 
      ? (displayData.reduce((sum, a) => sum + a.평점, 0) / displayData.length).toFixed(2)
      : 0;
    const totalMembers = displayData.reduce((sum, a) => sum + a.조회수, 0);
    const totalAnime = displayData.length;

    return { avgScore, totalMembers, totalAnime };
  }, [animeData, favorites, activeTab, searchTerm, filterYear]);

  const stats = getStats();

  // 필터링 및 정렬
  const filteredAndSortedData = useCallback(() => {
    let filtered = activeTab === "보관함" 
      ? animeData.filter(anime => favorites.includes(anime.ID))
      : animeData;

    if (searchTerm) {
      filtered = filtered.filter(
        (anime) =>
          anime.제목.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    if (filterYear !== "전체") {
      filtered = filtered.filter((anime) => anime.년도 === filterYear);
    }

    const sorted = [...filtered];
    switch (sortBy) {
      case "평점순":
        sorted.sort((a, b) => b.평점 - a.평점);
        break;
      case "인기순":
        sorted.sort((a, b) => a.인기순위 - b.인기순위);
        break;
      case "조회수순":
        sorted.sort((a, b) => b.조회수 - a.조회수);
        break;
      case "최신순":
        sorted.sort((a, b) => {
          const yearA = parseInt(b.년도) || 0;
          const yearB = parseInt(a.년도) || 0;
          return yearA - yearB;
        });
        break;
      case "오래된순":
        sorted.sort((a, b) => {
          const yearA = parseInt(a.년도) || 0;
          const yearB = parseInt(b.년도) || 0;
          return yearA - yearB;
        });
        break;
      default:
        break;
    }

    return sorted;
  }, [animeData, searchTerm, sortBy, filterYear, favorites, activeTab]);

  // 표시할 데이터 업데이트
  useEffect(() => {
    const filtered = filteredAndSortedData();
    setDisplayedItems(filtered.slice(0, displayCount));
  }, [displayCount, filteredAndSortedData]);

  // 무한 스크롤 감지
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && !isLoadingMore && displayedItems.length > 0) {
          const filtered = filteredAndSortedData();
          if (displayCount < filtered.length) {
            setIsLoadingMore(true);
            setTimeout(() => {
              setDisplayCount((prev) => prev + ITEMS_PER_PAGE);
              setIsLoadingMore(false);
            }, 300);
          }
        }
      },
      { threshold: 0.1 }
    );

    if (observerTarget.current) {
      observer.observe(observerTarget.current);
    }

    return () => {
      if (observerTarget.current) {
        observer.unobserve(observerTarget.current);
      }
    };
  }, [displayCount, isLoadingMore, displayedItems.length, filteredAndSortedData]);

  const uniqueYears = Array.from(new Set(animeData.map((anime) => anime.년도).filter(Boolean)))
    .sort((a, b) => parseInt(b) - parseInt(a));

  const sortOptions = ["평점순", "인기순", "조회수순", "최신순", "오래된순"];

  const handleTabChange = (tab: "전체" | "보관함") => {
    setActiveTab(tab);
    setDisplayCount(ITEMS_PER_PAGE);
    setSearchTerm("");
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-indigo-50 dark:from-slate-900 dark:via-slate-950 dark:to-slate-900 transition-colors duration-300">
      {/* 헤더 */}
      <header className="sticky top-0 z-50 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border-b border-gray-100 dark:border-gray-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* 로고 및 탭 */}
          <div className="flex items-center justify-between py-4 border-b border-gray-100 dark:border-gray-800">
            <div className="flex items-center gap-2 animate-fade-in-up">
              <div className="w-8 h-8 bg-gradient-to-br from-blue-600 to-indigo-600 rounded-lg flex items-center justify-center shadow-lg">
                <Sparkles className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-gradient">애니메이션</h1>
                <p className="text-xs text-gray-500 dark:text-gray-400">19,868개</p>
              </div>
            </div>

            {/* 탭 */}
            <div className="flex gap-6">
              <button
                onClick={() => handleTabChange("전체")}
                className={`px-0 py-2 font-semibold border-b-2 transition-all duration-300 text-sm ${
                  activeTab === "전체"
                    ? "border-blue-600 text-blue-600 dark:text-blue-400"
                    : "border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200"
                }`}
              >
                전체
              </button>
              <button
                onClick={() => handleTabChange("보관함")}
                className={`px-0 py-2 font-semibold border-b-2 transition-all duration-300 text-sm flex items-center gap-1 ${
                  activeTab === "보관함"
                    ? "border-blue-600 text-blue-600 dark:text-blue-400"
                    : "border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200"
                }`}
              >
                <Heart className="w-4 h-4" />
                {favorites.length}
              </button>
            </div>
          </div>

          {/* 검색 및 필터 */}
          <div className="py-4 space-y-3">
            {/* 검색 바 */}
            <div className="relative animate-fade-in-up">
              <Search className="absolute left-3 top-2.5 w-4 h-4 text-gray-400 dark:text-gray-500" />
              <Input
                type="text"
                placeholder="애니메이션 검색..."
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setDisplayCount(ITEMS_PER_PAGE);
                }}
                className="pl-10 bg-gray-50 dark:bg-slate-800 border-gray-200 dark:border-gray-700 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-gray-500 rounded-lg focus:ring-2 focus:ring-blue-600 focus:border-transparent text-sm"
              />
            </div>

            {/* 정렬 및 필터 */}
            <div className="flex flex-wrap gap-2 items-center animate-fade-in-up">
              <div className="flex gap-2 overflow-x-auto pb-1 flex-1">
                {sortOptions.map((option) => (
                  <button
                    key={option}
                    onClick={() => {
                      setSortBy(option);
                      setDisplayCount(ITEMS_PER_PAGE);
                    }}
                    className={`px-3 py-1.5 rounded-lg font-semibold transition-all duration-300 whitespace-nowrap text-xs ${
                      sortBy === option
                        ? "bg-blue-600 text-white shadow-md"
                        : "bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700"
                    }`}
                  >
                    {option}
                  </button>
                ))}
              </div>

              <select
                value={filterYear}
                onChange={(e) => {
                  setFilterYear(e.target.value);
                  setDisplayCount(ITEMS_PER_PAGE);
                }}
                className="px-3 py-1.5 bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg text-gray-700 dark:text-gray-300 font-semibold hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors text-xs"
              >
                <option value="전체">년도: 전체</option>
                {uniqueYears.map((year) => (
                  <option key={year} value={year}>
                    년도: {year}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </header>

      {/* 메인 콘텐츠 */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {loading ? (
          <div className="flex justify-center items-center min-h-96">
            <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
          </div>
        ) : (
          <>
            {/* 통계 카드 */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-6">
              {[
                { label: "평균 평점", value: stats.avgScore, color: "from-blue-600 to-blue-400", icon: "⭐" },
                { label: "총 조회수", value: `${(stats.totalMembers / 1000000).toFixed(1)}M`, color: "from-purple-600 to-purple-400", icon: "👥" },
                { label: "애니메이션 수", value: stats.totalAnime.toLocaleString(), color: "from-pink-600 to-pink-400", icon: "📺" }
              ].map((stat, idx) => (
                <div
                  key={idx}
                  className="toss-card p-4 hover-lift animate-fade-in-scale"
                  style={{ animationDelay: `${idx * 0.1}s` }}
                >
                  <div className={`inline-block p-2 rounded-lg bg-gradient-to-br ${stat.color} text-white mb-2`}>
                    {stat.icon}
                  </div>
                  <p className="text-gray-600 dark:text-gray-400 text-xs font-medium mb-1">{stat.label}</p>
                  <p className="text-2xl font-bold text-gray-900 dark:text-white">{stat.value}</p>
                </div>
              ))}
            </div>

            {/* 그래프 섹션 */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
              {/* 평점 분포 */}
              <div className="toss-card p-4 animate-fade-in-up" style={{ animationDelay: "0.2s" }}>
                <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-3">평점 분포</h3>
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={chartData.scoreData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                    <XAxis dataKey="range" stroke="#9ca3af" tick={{ fontSize: 12 }} />
                    <YAxis stroke="#9ca3af" tick={{ fontSize: 12 }} />
                    <Tooltip contentStyle={{ backgroundColor: "#f8f9fa", border: "1px solid #e5e7eb", borderRadius: "8px", fontSize: 12 }} />
                    <Bar dataKey="count" fill="#0052cc" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* 년도별 애니 수 */}
              <div className="toss-card p-4 animate-fade-in-up" style={{ animationDelay: "0.3s" }}>
                <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-3">년도별 애니메이션</h3>
                <ResponsiveContainer width="100%" height={250}>
                  <LineChart data={chartData.yearChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                    <XAxis dataKey="year" stroke="#9ca3af" tick={{ fontSize: 12 }} />
                    <YAxis stroke="#9ca3af" tick={{ fontSize: 12 }} />
                    <Tooltip contentStyle={{ backgroundColor: "#f8f9fa", border: "1px solid #e5e7eb", borderRadius: "8px", fontSize: 12 }} />
                    <Line type="monotone" dataKey="count" stroke="#ff6b6b" strokeWidth={2} dot={{ fill: "#ff6b6b", r: 4 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>

              {/* 상위 장르 */}
              <div className="toss-card p-4 lg:col-span-2 animate-fade-in-up" style={{ animationDelay: "0.4s" }}>
                <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-3">상위 장르</h3>
                <ResponsiveContainer width="100%" height={250}>
                  <PieChart>
                    <Pie
                      data={chartData.topGenres}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={({ name, value }) => `${name} (${value})`}
                      outerRadius={70}
                      fill="#8884d8"
                      dataKey="value"
                    >
                      {chartData.topGenres.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ backgroundColor: "#f8f9fa", border: "1px solid #e5e7eb", borderRadius: "8px", fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 애니메이션 목록 */}
            {displayedItems.length === 0 ? (
              <div className="text-center py-16 animate-fade-in-up">
                <p className="text-gray-500 dark:text-gray-400 text-sm">
                  {activeTab === "보관함" ? "보관함이 비어있습니다." : "검색 결과가 없습니다."}
                </p>
              </div>
            ) : (
              <>
                {/* 애니메이션 그리드 */}
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                  {displayedItems.map((anime, index) => (
                    <div
                      key={anime.ID}
                      className="group cursor-pointer transition-all duration-300 animate-fade-in-scale relative"
                      style={{ animationDelay: `${(index % 10) * 0.05}s` }}
                    >
                      {/* 포스터 이미지 */}
                      <div
                        onClick={() => setSelectedAnime(anime)}
                        className="relative overflow-hidden rounded-xl shadow-sm dark:shadow-md bg-gray-200 dark:bg-slate-800 aspect-[3/4] hover-lift group"
                      >
                        <img
                          src={anime.이미지URL}
                          alt={anime.제목}
                          className="w-full h-full object-cover group-hover:brightness-75 dark:group-hover:brightness-125 transition-all duration-300"
                          onError={(e) => {
                            e.currentTarget.src = DEFAULT_IMAGE;
                          }}
                        />

                        {/* 번호 배지 */}
                        <div className="absolute top-2 left-2 w-6 h-6 bg-gradient-to-br from-blue-600 to-indigo-600 text-white rounded-full flex items-center justify-center font-bold text-xs shadow-md">
                          {index + 1}
                        </div>

                          {/* 즐겨찾기 버튼 - 마우스 호버 시만 보임 */}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleFavorite(anime.ID);
                          }}
                          className="absolute top-1.5 right-1.5 z-30 p-1.5 rounded-full bg-white/80 dark:bg-slate-800/80 hover:bg-white dark:hover:bg-slate-800 shadow-md transition-all duration-200 active:scale-90 opacity-0 group-hover:opacity-100 hover:shadow-lg"
                        >
                          <Heart
                            className={`w-5 h-5 transition-all duration-200 ${
                              favorites.includes(anime.ID)
                                ? "fill-red-500 text-red-500"
                                : "text-gray-400 dark:text-gray-400 hover:text-red-500"
                            }`}
                          />
                        </button>

                        {/* 정보 오버레이 */}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col justify-end p-2">
                          <h3 className="text-white font-bold text-xs line-clamp-2 mb-1">
                            {anime.제목}
                          </h3>
                          <div className="flex flex-col gap-0.5 text-xs text-gray-200">
                            <span>⭐ {anime.평점}</span>
                            <span>👥 {(anime.조회수 / 1000).toFixed(0)}K</span>
                            {anime.년도 && <span>📅 {anime.년도}</span>}
                          </div>
                        </div>
                      </div>

                      {/* 제목 */}
                      <p className="mt-2 text-xs font-semibold text-gray-900 dark:text-white line-clamp-2 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                        {anime.제목}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400 line-clamp-1 mt-0.5">{anime.장르.split("|")[0]}</p>
                    </div>
                  ))}
                </div>

                {/* 로딩 더 표시기 */}
                <div ref={observerTarget} className="flex justify-center py-6">
                  {isLoadingMore && (
                    <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
                  )}
                </div>

                {/* 끝 도달 메시지 */}
                {displayedItems.length === filteredAndSortedData().length &&
                  displayedItems.length > 0 && (
                    <div className="text-center py-6">
                      <p className="text-gray-500 dark:text-gray-400 text-sm">모든 애니메이션을 불러왔습니다.</p>
                    </div>
                  )}
              </>
            )}
          </>
        )}
      </main>

      {/* 상세 정보 팝업 */}
      {selectedAnime && (
        <div
          className="fixed inset-0 bg-black/50 dark:bg-black/70 z-50 flex items-center justify-center p-4 animate-fade-in-scale"
          onClick={() => setSelectedAnime(null)}
        >
          <div
            className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto animate-fade-in-up"
            onClick={(e) => e.stopPropagation()}
          >
            {/* 헤더 */}
            <div className="sticky top-0 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-slate-800 dark:to-slate-900 border-b border-gray-200 dark:border-gray-800 p-4 flex justify-between items-center rounded-t-2xl">
              <h2 className="text-lg font-bold text-gray-900 dark:text-white line-clamp-2">{selectedAnime.제목}</h2>
              <button
                onClick={() => setSelectedAnime(null)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors flex-shrink-0 ml-2"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* 콘텐츠 */}
            <div className="p-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* 포스터 이미지 */}
                <div className="md:col-span-1">
                  <img
                    src={selectedAnime.이미지URL}
                    alt={selectedAnime.제목}
                    className="w-full rounded-xl shadow-md object-cover aspect-[3/4]"
                    onError={(e) => {
                      e.currentTarget.src = DEFAULT_IMAGE;
                    }}
                  />
                  <button
                    onClick={() => toggleFavorite(selectedAnime.ID)}
                    className="w-full mt-4 py-2.5 rounded-lg font-semibold transition-all duration-300 flex items-center justify-center gap-2 bg-gradient-to-r from-blue-600 to-indigo-600 text-white hover:shadow-lg active:scale-95 text-sm"
                  >
                    <Heart
                      className={`w-4 h-4 ${
                        favorites.includes(selectedAnime.ID)
                          ? "fill-white"
                          : ""
                      }`}
                    />
                    {favorites.includes(selectedAnime.ID) ? "제거" : "추가"}
                  </button>
                </div>

                {/* 상세 정보 */}
                <div className="md:col-span-2 space-y-3">
                  {/* 기본 정보 */}
                  <div className="grid grid-cols-2 gap-3">
                    {[
                      { label: "평점", value: `⭐ ${selectedAnime.평점}`, color: "from-blue-100 to-blue-50 dark:from-blue-900 dark:to-blue-800" },
                      { label: "인기순위", value: `#${selectedAnime.인기순위}`, color: "from-purple-100 to-purple-50 dark:from-purple-900 dark:to-purple-800" },
                      { label: "조회수", value: `${(selectedAnime.조회수 / 1000).toFixed(0)}K`, color: "from-pink-100 to-pink-50 dark:from-pink-900 dark:to-pink-800" },
                      { label: "년도", value: selectedAnime.년도 || "-", color: "from-green-100 to-green-50 dark:from-green-900 dark:to-green-800" }
                    ].map((info, idx) => (
                      <div key={idx} className={`bg-gradient-to-br ${info.color} p-3 rounded-lg`}>
                        <p className="text-xs text-gray-600 dark:text-gray-400 font-medium mb-0.5">{info.label}</p>
                        <p className="text-base font-bold text-gray-900 dark:text-white">{info.value}</p>
                      </div>
                    ))}
                  </div>

                  {/* 추가 정보 */}
                  <div className="space-y-2">
                    {selectedAnime.에피소드 && (
                      <div>
                        <p className="text-xs font-semibold text-gray-900 dark:text-white mb-0.5">에피소드</p>
                        <p className="text-sm text-gray-600 dark:text-gray-400">{selectedAnime.에피소드}</p>
                      </div>
                    )}
                    {selectedAnime.상태 && (
                      <div>
                        <p className="text-xs font-semibold text-gray-900 dark:text-white mb-0.5">상태</p>
                        <p className="text-sm text-gray-600 dark:text-gray-400">{selectedAnime.상태}</p>
                      </div>
                    )}
                    {selectedAnime.장르 && (
                      <div>
                        <p className="text-xs font-semibold text-gray-900 dark:text-white mb-1">장르</p>
                        <div className="flex flex-wrap gap-1.5">
                          {selectedAnime.장르.split("|").map((genre, idx) => (
                            <span
                              key={idx}
                              className="px-2.5 py-1 bg-gradient-to-r from-blue-100 to-indigo-100 dark:from-blue-900 dark:to-indigo-900 text-blue-700 dark:text-blue-200 text-xs font-semibold rounded-full"
                            >
                              {genre.trim()}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* 줄거리 */}
                  {selectedAnime.줄거리 && (
                    <div className="border-t border-gray-200 dark:border-gray-800 pt-3">
                      <p className="text-xs font-semibold text-gray-900 dark:text-white mb-1.5">줄거리</p>
                      <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed line-clamp-6">
                        {selectedAnime.줄거리}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
