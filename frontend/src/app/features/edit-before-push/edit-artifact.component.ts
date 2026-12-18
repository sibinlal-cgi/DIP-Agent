import { ChangeDetectionStrategy, Component, OnInit, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { UserStory, UserStoryContent } from '../../core/models/artifact.model';

@Component({
  selector: 'app-edit-artifact',
  standalone: true,
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="edit-form">
      @for (story of draft(); track story.id) {
        <label class="field">
          <span class="field-label">{{ story.id }} ({{ story.story_type }})</span>
          <textarea [ngModel]="story.statement" (ngModelChange)="story.statement = $event" rows="2"></textarea>
        </label>
      }
      <div class="actions">
        <button type="button" (click)="cancel.emit()">Cancel</button>
        <button type="button" class="primary" (click)="save.emit({ user_stories: draft() })">Save</button>
      </div>
    </div>
  `,
  styles: `
    .edit-form { display: flex; flex-direction: column; gap: 0.75rem; }
    .field { display: flex; flex-direction: column; gap: 0.25rem; }
    .field-label { font-size: 0.8rem; font-weight: 600; }
    textarea { font: inherit; padding: 0.5rem; }
    .actions { display: flex; gap: 0.5rem; justify-content: flex-end; }
    .primary { font-weight: 600; }
  `,
})
export class EditArtifactComponent implements OnInit {
  readonly userStories = input.required<UserStory[]>();
  readonly save = output<UserStoryContent>();
  readonly cancel = output<void>();

  readonly draft = signal<UserStory[]>([]);

  ngOnInit(): void {
    this.draft.set(this.userStories().map((s) => ({ ...s })));
  }
}
