import { PageRead } from './page.model';

export interface RequirementGroupRead {
  id: string;
  name: string;
  created_at: string;
  pages: PageRead[];
}
