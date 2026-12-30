import type { Metadata } from "next";
import Link from "next/link";
import SideMenu from "@/components/Nav/SideMenu";
import DataTable from "@/components/Ui/DataTable";
import Pagination from "@/components/Pagination";
import SourcesSearch from "@/components/SourcesSearch";
import SourcesTagFilter from "@/components/SourcesTagFilter";
import { getAllSources, searchSources } from "@/services/sourceService";
import type { Source, Hashtag } from "@/services/sourceService";
import { getAllHashtags } from "@/services/hashtagService";

/** Always render on the server per request; no static generation or cache. */
export const dynamic = "force-dynamic";

interface SearchParams {
  page?: string;
  limit?: string;
  search?: string;
  tag?: string;
}

interface SourcesPageProps {
  searchParams: Promise<SearchParams>;
}

export async function generateMetadata({
  searchParams,
}: SourcesPageProps): Promise<Metadata> {
  const resolved = await searchParams;
  const searchQuery = resolved.search?.trim() || "";
  const tagQuery = resolved.tag?.trim() || "";

  let title = "Kaynaklar";
  let description = "Onaylı içerik kaynakları listesi.";

  if (searchQuery) {
    title = `Kaynaklar - "${searchQuery}" araması`;
    description = `"${searchQuery}" için kaynak arama sonuçları.`;
  } else if (tagQuery) {
    title = `Kaynaklar - #${tagQuery}`;
    description = `#${tagQuery} etiketli onaylı içerik kaynakları listesi.`;
  }

  return {
    title,
    description,
  };
}

export default async function Sources({ searchParams }: SourcesPageProps) {
  // Extract pagination and filter parameters from search params
  const resolvedSearchParams = await searchParams;
  const page = resolvedSearchParams.page ? parseInt(resolvedSearchParams.page, 10) : 1;
  const limit = resolvedSearchParams.limit ? parseInt(resolvedSearchParams.limit, 10) : 10;
  const searchQuery = resolvedSearchParams.search?.trim() || "";
  const tagQuery = resolvedSearchParams.tag?.trim() || "";

  // SSR: fetch sources and available tags in parallel
  const [sourcesData, hashtagsData] = await Promise.all([
    searchQuery
      ? searchSources(searchQuery, page, limit)
      : getAllSources(page, limit, { cache: "no-store" }, tagQuery || undefined),
    getAllHashtags(1, 100, { cache: "no-store" }),
  ]);

  const availableTags = (hashtagsData.data || []).map((t) => ({
    id: t.id,
    name: t.name,
  }));

  const renderHashtags = (tags: Hashtag[]) => {
    if (!tags || tags.length === 0) return "-";
    return (
      <div className="flex flex-wrap gap-1.5">
        {tags.map((hashtag) => {
          const isSelected =
            tagQuery.toLowerCase() === hashtag.name.toLowerCase();
          return (
            <Link
              key={hashtag.id}
              href={`/kaynaklar?tag=${encodeURIComponent(hashtag.name)}`}
              className={`inline-block px-2 py-0.5 text-xs rounded-full transition-colors ${
                isSelected
                  ? "bg-blue-600 text-white"
                  : "bg-gray-100 text-gray-700 hover:bg-blue-100 hover:text-blue-700 dark:bg-DarkLightGrey dark:text-gray-200 dark:hover:bg-blue-900 dark:hover:text-blue-200"
              }`}
            >
              #{hashtag.name}
            </Link>
          );
        })}
      </div>
    );
  };

  const preparedData = sourcesData.data.map((source: Source) => ({
    title: source.title,
    description: source.description,
    url: source.url,
    hashtags: renderHashtags(source.tags),
  }));

  const paginationQueryParams: Record<string, string> | undefined = searchQuery
    ? { search: searchQuery }
    : tagQuery
      ? { tag: tagQuery }
      : undefined;

  return (
    <div className="flex py-5 basis-full xl:basis-3/4">
      <SideMenu />
      <div className="flex flex-wrap w-full justify-center text-left">
        <div className="flex flex-wrap items-center justify-center md:justify-between gap-3 w-full bg-white dark:bg-DarkerGrey dark:border-DarkLightGrey mx-2 p-4 rounded-lg border-gray-300 border text-gray-600 dark:text-white">
          <div className="text-3xl text-bold flex flex-wrap items-center gap-2">
            <span>Kaynaklar</span>
            {sourcesData.meta && (
              <span className="text-sm font-normal text-gray-500">
                ({sourcesData.meta.total} kaynak)
              </span>
            )}
            {searchQuery && (
              <span className="text-lg font-normal text-blue-600 dark:text-blue-400">
                &quot;{searchQuery}&quot; için sonuçlar
              </span>
            )}
            {!searchQuery && tagQuery && (
              <span className="inline-flex items-center gap-1.5 text-sm font-medium px-2.5 py-1 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300">
                #{tagQuery}
                <Link
                  href="/kaynaklar"
                  aria-label="Etiket filtresini temizle"
                  className="hover:text-blue-900 dark:hover:text-white font-bold"
                >
                  ×
                </Link>
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <SourcesTagFilter tags={availableTags} />
            <SourcesSearch className="max-w-md" />
          </div>
        </div>

        {!sourcesData.data || sourcesData.data.length === 0 ? (
          <div className="flex flex-col items-center justify-center w-full bg-white mx-2 mt-2 p-8 rounded-lg border-gray-300 border text-gray-600 dark:bg-DarkerGrey dark:border-DarkLightGrey dark:text-white text-center">
            <h2 className="text-2xl font-bold mb-4">Kaynak Bulunamadı</h2>
            <p className="text-gray-500 dark:text-gray-400 mb-4">
              {searchQuery
                ? `"${searchQuery}" araması için sonuç bulunamadı.`
                : tagQuery
                  ? `#${tagQuery} etiketi için kaynak bulunamadı.`
                  : "Henüz hiç kaynak eklenmemiş veya veriler yüklenirken bir hata oluştu."}
            </p>
            {(searchQuery || tagQuery) && (
              <Link
                href="/kaynaklar"
                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors"
              >
                Filtreyi Temizle
              </Link>
            )}
          </div>
        ) : (
          <>
            <DataTable
              data={preparedData}
              onView={false}
              onEdit={false}
              onDelete={false}
            />

            {/* Pagination — preserve search or tag filter in page links for SSR */}
            {sourcesData.meta && (
              <Pagination
                meta={sourcesData.meta}
                baseUrl="/kaynaklar"
                queryParams={paginationQueryParams}
              />
            )}
          </>
        )}
      </div>
    </div>
  );
}