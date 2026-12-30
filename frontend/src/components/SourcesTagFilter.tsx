'use client';

import React from "react";
import { useRouter, useSearchParams } from "next/navigation";

export interface FilterTag {
  id: number;
  name: string;
}

interface SourcesTagFilterProps {
  tags: FilterTag[];
  className?: string;
}

const SourcesTagFilter: React.FC<SourcesTagFilterProps> = ({
  tags,
  className = "",
}) => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const currentTag = searchParams.get("tag") || "";

  const handleTagChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const selectedTag = e.target.value;
    const params = new URLSearchParams(searchParams);

    // Clear search when switching tag filter so results and pagination stay consistent
    params.delete("search");

    if (selectedTag) {
      params.set("tag", selectedTag);
      params.set("page", "1");
    } else {
      params.delete("tag");
      params.delete("page");
    }

    const queryString = params.toString();
    router.push(queryString ? `/kaynaklar?${queryString}` : "/kaynaklar");
  };

  const hasCurrentTagInList =
    !currentTag ||
    tags.some((t) => t.name.toLowerCase() === currentTag.toLowerCase());

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <select
        aria-label="Etikete göre filtrele"
        value={currentTag}
        onChange={handleTagChange}
        className="w-full sm:w-48 px-3 py-2 text-sm text-gray-700 bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-DarkerGrey dark:border-DarkLightGrey dark:text-white"
      >
        <option value="">Tüm Etiketler</option>
        {!hasCurrentTagInList && (
          <option value={currentTag}>#{currentTag}</option>
        )}
        {tags.map((tag) => (
          <option key={tag.id} value={tag.name}>
            #{tag.name}
          </option>
        ))}
      </select>
    </div>
  );
};

export default SourcesTagFilter;
