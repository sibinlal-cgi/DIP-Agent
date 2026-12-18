import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import {
  DeveloperActivity,
  DeveloperRead,
  RecommendationFeedback,
  RecommendationRead,
} from '../models/developer.model';

@Injectable({ providedIn: 'root' })
export class DeveloperService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/developers`;

  createOrGet(displayName: string, email?: string): Observable<DeveloperRead> {
    return this.http.post<DeveloperRead>(this.baseUrl, { display_name: displayName, email: email || null });
  }

  list(): Observable<DeveloperRead[]> {
    return this.http.get<DeveloperRead[]>(this.baseUrl);
  }

  getActivity(developerId: string): Observable<DeveloperActivity> {
    return this.http.get<DeveloperActivity>(`${this.baseUrl}/${developerId}/activity`);
  }

  generateRecommendations(developerId: string): Observable<RecommendationRead[]> {
    return this.http.post<RecommendationRead[]>(`${this.baseUrl}/${developerId}/recommendations/generate`, {});
  }

  getRecommendations(developerId: string): Observable<RecommendationRead[]> {
    return this.http.get<RecommendationRead[]>(`${this.baseUrl}/${developerId}/recommendations`);
  }

  submitFeedback(recommendationId: string, feedback: RecommendationFeedback): Observable<RecommendationRead> {
    return this.http.post<RecommendationRead>(`${environment.apiBaseUrl}/recommendations/${recommendationId}/feedback`, {
      feedback,
    });
  }
}
