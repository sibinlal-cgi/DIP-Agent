import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { ArtifactRead } from '../models/artifact.model';

export type StageId = 'summary' | 'user_story' | 'acceptance_criteria' | 'test_scenarios' | 'workflow_diagram';

export interface ArtifactStageEvent {
  stage: StageId;
  artifact: ArtifactRead;
}

@Injectable({ providedIn: 'root' })
export class ArtifactService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/artifacts`;

  generate(pageId: string): Observable<ArtifactRead[]> {
    return this.http.post<ArtifactRead[]>(`${this.baseUrl}/generate`, { page_id: pageId });
  }

  generateStream(pageId: string): Observable<ArtifactStageEvent> {
    return new Observable<ArtifactStageEvent>((subscriber) => {
      const url = `${this.baseUrl}/generate/stream?page_id=${encodeURIComponent(pageId)}`;
      const source = new EventSource(url);

      source.addEventListener('stage', (evt) => {
        subscriber.next(JSON.parse((evt as MessageEvent).data) as ArtifactStageEvent);
      });
      source.addEventListener('done', () => {
        subscriber.complete();
        source.close();
      });
      source.addEventListener('stage-error', (evt) => {
        const payload = JSON.parse((evt as MessageEvent).data) as { stage: string; message: string };
        subscriber.error(new Error(payload.message));
        source.close();
      });
      source.addEventListener('error', () => {
        subscriber.error(new Error('Connection to the server was lost while generating artifacts.'));
        source.close();
      });

      return () => source.close();
    });
  }

  getForPage(pageId: string): Observable<ArtifactRead[]> {
    return this.http.get<ArtifactRead[]>(`${environment.apiBaseUrl}/pages/${pageId}/artifacts`);
  }

  update(artifactId: string, content: unknown): Observable<ArtifactRead> {
    return this.http.put<ArtifactRead>(`${this.baseUrl}/${artifactId}`, { content });
  }
}
