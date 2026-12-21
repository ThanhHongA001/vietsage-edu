import { filter, firstValueFrom } from 'rxjs';
import { RealtimeService, resolveResourceTopic } from './realtime.service';

describe('RealtimeService', () => {
  it('maps API routes to semantic resource topics', () => {
    expect(resolveResourceTopic('/api/v1/admin/students/123')).toBe('students');
    expect(resolveResourceTopic('/api/v1/admin/teachers')).toBe('teachers');
    expect(resolveResourceTopic('/api/v1/admin/tuition/batch')).toBe('tuition');
    expect(resolveResourceTopic('/api/v1/hn212/events')).toBe('devices');
    expect(resolveResourceTopic('/api/v1/admin/leave-requests/1/status')).toBe(
      'leave_requests',
    );
    expect(resolveResourceTopic('/api/v1/admin/homeworks')).toBe('homeworks');
    expect(resolveResourceTopic('/api/v1/admin/scores')).toBe('scores');
    expect(resolveResourceTopic('/api/v1/admin/school-profile')).toBe(
      'settings',
    );
  });

  it('emits mutation update events to subscribers and ignores auth routes', async () => {
    const service = new RealtimeService();
    const nextUpdatePromise = firstValueFrom(
      service.stream().pipe(filter((ev) => ev.type === 'update')),
    );

    service.emitMutation('POST', '/api/v1/auth/login');
    service.emitMutation('POST', '/api/v1/admin/teachers?foo=bar');

    const event = await nextUpdatePromise;
    expect(event.type).toBe('update');
    expect(event.data).toMatchObject({
      type: 'mutation',
      resource: 'teachers',
      method: 'POST',
      path: '/api/v1/admin/teachers',
    });
  });

  it('emits an immediate heartbeat event on subscribe', async () => {
    const service = new RealtimeService();
    const firstEvent = await firstValueFrom(service.stream());
    expect(firstEvent.type).toBe('heartbeat');
    expect(firstEvent.data).toMatchObject({
      type: 'heartbeat',
      resource: 'system',
    });
  });
});
