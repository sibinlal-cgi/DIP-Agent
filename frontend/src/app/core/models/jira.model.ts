export type JiraPushMode = 'separate' | 'single';

export interface JiraPushResponse {
  story_id: string;
  issue_key: string;
  issue_url: string;
  already_existed: boolean;
}
