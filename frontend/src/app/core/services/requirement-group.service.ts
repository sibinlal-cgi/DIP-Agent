import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { BusinessWorkflowRead } from '../models/business-workflow.model';
import { RequirementGroupRead } from '../models/requirement-group.model';

@Injectable({ providedIn: 'root' })
export class RequirementGroupService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/requirement-groups`;

  create(name: string, confluencePageIds: string[], folderPaths?: string[]): Observable<RequirementGroupRead> {
    return this.http.post<RequirementGroupRead>(this.baseUrl, {
      name,
      confluence_page_ids: confluencePageIds,
      folder_paths: folderPaths || null,
    });
  }

  get(groupId: string): Observable<RequirementGroupRead> {
    return this.http.get<RequirementGroupRead>(`${this.baseUrl}/${groupId}`);
  }

  generate(groupId: string): Observable<BusinessWorkflowRead> {
    return this.http.post<BusinessWorkflowRead>(`${this.baseUrl}/${groupId}/generate`, {});
  }

  getWorkflow(groupId: string): Observable<BusinessWorkflowRead> {
    return this.http.get<BusinessWorkflowRead>(`${this.baseUrl}/${groupId}/workflow`);
  }
}
