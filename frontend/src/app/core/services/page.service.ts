import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { PageRead, PageSearchResult } from '../models/page.model';

@Injectable({ providedIn: 'root' })
export class PageService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/pages`;

  search(query: string): Observable<PageSearchResult[]> {
    return this.http.get<PageSearchResult[]>(`${this.baseUrl}/search`, { params: { q: query } });
  }

  fetch(confluencePageId: string): Observable<PageRead> {
    return this.http.post<PageRead>(`${this.baseUrl}/fetch`, { confluence_page_id: confluencePageId });
  }
}
