export interface PageRead {
  id: string;
  confluence_page_id: string;
  space_key: string | null;
  title: string;
  url: string | null;
  cleaned_text: string;
  last_fetched_at: string;
}

export interface PageSearchResult {
  confluence_page_id: string;
  title: string;
  space_key?: string | null;
  url?: string | null;
}
