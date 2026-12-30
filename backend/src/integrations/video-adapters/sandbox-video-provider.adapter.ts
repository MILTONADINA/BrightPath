import { Injectable } from '@nestjs/common';
import { randomBytes, randomUUID } from 'node:crypto';
import type { ProviderCallOutcome } from '../../common/graph-lms-video-provider-policy-helper';
import type {
  VideoHandoffOutcome,
  VideoHandoffRequest,
  VideoProviderAdapter,
  VideoRoomRequest,
} from './video-provider.adapter';

/** A scripted fault for the next call of one adapter method. */
export type SandboxVideoFault =
  'timeout_after_create' | 'timeout_before_create' | 'error';

/**
 * The only video adapter in release 1: a deterministic in-process test double.
 * It holds no keys, calls no network and loads no provider SDK. Rooms are
 * keyed by the correlation key exactly as a conforming provider must key them,
 * so repeated or lost creates never yield a second room. Faults are scripted
 * per method for tests (US-72.2: lose the room-creation response).
 */
@Injectable()
export class SandboxVideoProviderAdapter implements VideoProviderAdapter {
  private readonly rooms = new Map<string, string>();
  private readonly faults: {
    create: SandboxVideoFault[];
    find: SandboxVideoFault[];
    handoff: SandboxVideoFault[];
  } = { create: [], find: [], handoff: [] };
  /** Provider-side create effects, for exactly-one-room assertions. */
  createEffects = 0;

  scriptFault(method: 'create' | 'find' | 'handoff', fault: SandboxVideoFault) {
    this.faults[method].push(fault);
  }

  roomCount(): number {
    return this.rooms.size;
  }

  createRoom(request: VideoRoomRequest): Promise<ProviderCallOutcome> {
    const fault = this.faults.create.shift();
    if (fault === 'timeout_before_create')
      return Promise.resolve({ kind: 'timeout' });
    if (fault === 'error') return Promise.resolve({ kind: 'error' });
    let ref = this.rooms.get(request.correlationKey);
    if (!ref) {
      ref = `sbx_room_${randomUUID().replace(/-/g, '')}`;
      this.rooms.set(request.correlationKey, ref);
      this.createEffects += 1;
    }
    // The room exists but the response is lost.
    if (fault === 'timeout_after_create')
      return Promise.resolve({ kind: 'timeout' });
    return Promise.resolve({ kind: 'created', providerSessionRef: ref });
  }

  findRoom(
    _accountRef: string,
    correlationKey: string,
  ): Promise<ProviderCallOutcome> {
    const fault = this.faults.find.shift();
    if (fault === 'error') return Promise.resolve({ kind: 'error' });
    if (fault) return Promise.resolve({ kind: 'timeout' });
    const ref = this.rooms.get(correlationKey);
    return Promise.resolve(
      ref ? { kind: 'found', providerSessionRef: ref } : { kind: 'not_found' },
    );
  }

  issueParticipantHandoff(
    request: VideoHandoffRequest,
  ): Promise<VideoHandoffOutcome> {
    const fault = this.faults.handoff.shift();
    if (fault === 'error') return Promise.resolve({ kind: 'error' });
    if (fault) return Promise.resolve({ kind: 'timeout' });
    const known = [...this.rooms.values()].includes(request.providerSessionRef);
    if (!known) return Promise.resolve({ kind: 'error' });
    return Promise.resolve({
      kind: 'issued',
      handoffToken: `sbx_hof_${randomBytes(24).toString('base64url')}`,
    });
  }
}
