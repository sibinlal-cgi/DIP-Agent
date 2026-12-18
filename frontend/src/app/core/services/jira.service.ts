import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { JiraPushMode, JiraPushResponse } from '../models/jira.model';

@Injectable({ providedIn: 'root' })
export class JiraService {
  private readonly http = inject(HttpClient);

  pushToJira(artifactId: string, mode: JiraPushMode): Observable<JiraPushResponse[]> {
    return this.http.post<JiraPushResponse[]>(`${environment.apiBaseUrl}/artifacts/${artifactId}/push-to-jira`, {
      mode,
    });
  }
}
