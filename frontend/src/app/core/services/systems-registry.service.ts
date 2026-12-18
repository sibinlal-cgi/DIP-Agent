import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { SystemEntry } from '../models/business-workflow.model';

@Injectable({ providedIn: 'root' })
export class SystemsRegistryService {
  private readonly http = inject(HttpClient);

  list(): Observable<SystemEntry[]> {
    return this.http.get<SystemEntry[]>(`${environment.apiBaseUrl}/systems-registry`);
  }
}
