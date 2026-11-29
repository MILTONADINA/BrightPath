import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { tertiaryClock } from './tertiary-db.helper';
import {
  GRADUATION_NOW,
  ShapeDispatcher,
  graduationShapeWorld,
} from './tertiary-graduation-shape.spec-helper';
import { TertiaryInvitationCloseService } from './tertiary-invitation-close.service';
import { TertiaryInvitationDispatchService } from './tertiary-invitation-dispatch.service';
import { TertiaryInvitationController } from './tertiary-invitation.controller';
import { TertiaryInvitationService } from './tertiary-invitation.service';
import { SCHOOL } from './tertiary.spec-helper';

/** INV-CONTRACT-023: invite, withdraw, decline and dispatch all publish `invitationView`. */
describe('INV-CONTRACT-023 tertiary alumni invitation responses match their published DTOs', () => {
  beforeEach(() =>
    jest.spyOn(tertiaryClock, 'now').mockReturnValue(GRADUATION_NOW),
  );
  afterEach(() => jest.restoreAllMocks());

  function invitationWorld() {
    const s = graduationShapeWorld();
    const invitations = new TertiaryInvitationService(...s.args);
    const closes = new TertiaryInvitationCloseService(...s.args);
    const dispatches = new TertiaryInvitationDispatchService(
      ...s.args,
      new ShapeDispatcher(),
    );
    const invite = (n: number) =>
      invitations.invite(s.w.actor, {
        organization_id: SCHOOL,
        award_id: s.award.id,
        purpose: 'networking',
        recipient_kind: 'graduate',
        recipient_ref: `graduate-ref-${n}`,
        channel: 'email',
        intent_id: `intent-invite-${n}`,
      });
    const action = (name: string) => ({
      organization_id: SCHOOL,
      intent_id: `intent-action-${name}`,
    });
    return { s, invite, closes, dispatches, action };
  }

  it('invite: first write and replay', async () => {
    const { invite } = invitationWorld();
    const first = await invite(1);
    const replay = await invite(1);
    expect(replay.replayed).toBe(true);
    for (const body of [first, replay]) {
      expect(
        routeResponseMismatches(TertiaryInvitationController, 'invite', body),
      ).toEqual([]);
    }
  });

  it('withdraw, decline and dispatch: each transition and its repeat', async () => {
    const { s, invite, closes, dispatches, action } = invitationWorld();
    const toWithdraw = await invite(1);
    const toDecline = await invite(2);
    const toDispatch = await invite(3);
    const cases: Array<[string, () => Promise<unknown>]> = [
      [
        'withdraw',
        () => closes.close(s.w.actor, toWithdraw.id, action('w'), 'WITHDRAWN'),
      ],
      [
        'decline',
        () => closes.close(s.w.actor, toDecline.id, action('d'), 'DECLINED'),
      ],
      [
        'dispatch',
        () => dispatches.dispatch(s.w.actor, toDispatch.id, action('s')),
      ],
    ];
    // Collected, then asserted once outside the loop: every transition and its
    // repeat was really checked (an empty `cases` could not pass).
    const checked: Array<[string, string[]]> = [];
    for (const [handler, run] of cases) {
      for (const body of [await run(), await run()]) {
        checked.push([
          handler,
          routeResponseMismatches(TertiaryInvitationController, handler, body),
        ]);
      }
    }
    expect(checked).toEqual([
      ['withdraw', []],
      ['withdraw', []],
      ['decline', []],
      ['decline', []],
      ['dispatch', []],
      ['dispatch', []],
    ]);
  });
});
