import { Injectable, type MessageEvent } from '@nestjs/common';
import { Observable, Subject, filter, map, merge, timer } from 'rxjs';

export interface RealtimeChangeEvent {
  type: 'mutation' | 'heartbeat';
  resource: string;
  schoolId?: string | null;
  method?: string;
  path?: string;
  timestamp: string;
}

export function resolveResourceTopic(rawPath: string): string {
  const path = rawPath.split('?')[0].toLowerCase();
  if (
    path.includes('/super-admin/schools') ||
    path.includes('/super-admin/school-admins')
  ) {
    return 'schools';
  }
  if (path.includes('/hn212') || path.includes('/devices')) return 'devices';
  if (path.includes('/leave-requests')) return 'leave_requests';
  if (path.includes('/attendance')) return 'attendance';
  if (path.includes('/scores') || path.includes('/reward-discipline')) {
    return 'scores';
  }
  if (path.includes('/homeworks')) return 'homeworks';
  if (path.includes('/timetable')) return 'timetable';
  if (path.includes('/tuition')) return 'tuition';
  if (path.includes('/bus')) return 'bus';
  if (path.includes('/meals')) return 'meals';
  if (path.includes('/uniforms')) return 'uniforms';
  if (path.includes('/news')) return 'news';
  if (path.includes('/events')) return 'events';
  if (path.includes('/feedback')) return 'feedback';
  if (path.includes('/notifications')) return 'notifications';
  if (path.includes('/teachers')) return 'teachers';
  if (path.includes('/students')) return 'students';
  if (
    path.includes('/users') ||
    path.includes('/roles') ||
    path.includes('/permissions')
  ) {
    return 'users';
  }
  if (
    path.includes('/school-profile') ||
    path.includes('/academic-context') ||
    path.includes('/academic-structure')
  ) {
    return 'settings';
  }
  return 'general';
}

@Injectable()
export class RealtimeService {
  private readonly events$ = new Subject<RealtimeChangeEvent>();

  emitMutation(
    method: string,
    rawPath: string,
    schoolId?: string | null,
  ): void {
    const cleanPath = rawPath.split('?')[0];
    if (cleanPath.startsWith('/api/v1/auth/')) {
      return;
    }
    const resource = resolveResourceTopic(cleanPath);
    this.events$.next({
      type: 'mutation',
      resource,
      schoolId: schoolId ?? null,
      method: method.toUpperCase(),
      path: cleanPath,
      timestamp: new Date().toISOString(),
    });
  }

  stream(subscriber?: {
    role?: string;
    schoolId?: string | null;
  }): Observable<MessageEvent> {
    const changes$ = this.events$.asObservable().pipe(
      filter((event) => {
        if (!subscriber || subscriber.role === 'super_admin') {
          return true;
        }
        if (!subscriber.schoolId || !event.schoolId) {
          return true;
        }
        return event.schoolId === subscriber.schoolId;
      }),
      map((data): MessageEvent => ({
        type: 'update',
        data,
      })),
    );
    const heartbeat$ = timer(0, 25000).pipe(
      map((): MessageEvent => ({
        type: 'heartbeat',
        data: {
          type: 'heartbeat' as const,
          resource: 'system',
          timestamp: new Date().toISOString(),
        },
      })),
    );
    return merge(changes$, heartbeat$);
  }
}
