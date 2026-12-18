import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { DependencyGraph } from '../models/dependency-graph.model';

@Injectable({ providedIn: 'root' })
export class DependencyGraphService {
  private readonly http = inject(HttpClient);

  get(pageId: string, depth = 2): Observable<DependencyGraph> {
    return this.http.get<DependencyGraph>(`${environment.apiBaseUrl}/pages/${pageId}/dependency-graph`, {
      params: { depth },
    });
  }
}
