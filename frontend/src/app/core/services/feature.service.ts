import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { RequirementGroupRead } from '../models/requirement-group.model';

@Injectable({ providedIn: 'root' })
export class FeatureService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/features`;

  build(name: string, seedConfluencePageId: string, depth = 2): Observable<RequirementGroupRead> {
    return this.http.post<RequirementGroupRead>(this.baseUrl, {
      name,
      seed_confluence_page_id: seedConfluencePageId,
      depth,
    });
  }
}
