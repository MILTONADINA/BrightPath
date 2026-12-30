"""Assemble command-bound dispositions without treating subsets as ADR closure."""
import json
from pathlib import Path

EV = Path(__file__).resolve().parent
START = '914aaf734293da2f971747509cf1919c72cf6dba'

ACTS = {
    'ADR-012 D1': 'Record Android PIDs during each custody phase and collect PID-filtered package logcat and package-only crash evidence; supply separately authorized independent extraction coverage on a dedicated lab target. The attempted UID-only filter is unsupported here; never fall back to global logs or probe root on this owner phone.',
    'ADR-012 D2': 'Owner separately approves dedicated-phone reboot/first-unlock/background sync, screen-lock removal/re-add and OS upgrade; supply an app-upgrade pair. Complete O10 delivery with NestJS recheck or obtain the competent explicit RPO disposition allowed by the rule. Do not call retained quarantined work delivery.',
    'ADR-012 D3': 'Supply a second Android and owner-approved real device transfer; supply an iPhone pair and owner-approved encrypted backup/restore. The package-only uninstall/reinstall subset does not close those transfers.',
    'ADR-012 D4': 'Supply a second representative physical software-only low-end Android. Obtain an actual StrongBox/TEE classification with a suitable reviewed probe/API tier; the real API-29 result secure_hardware_unspecified must not be relabelled TEE. No emulator or fixed-probe substitute.',
    'ADR-012 D5': 'Supply an already-rooted dedicated lab phone under separate authorization (never root this owner phone), plus a reviewed live local-provider server-side revoke/one-refresh driver and synthetic credential injection that never prints credentials. Same-UID synthetic extraction is not server revocation.',
    'ADR-012 D6': 'Supply production O10 same-principal/scope rebind with NestJS recheck and delivery evidence, or the competent explicit RPO disposition the rule allows. Synthetic A/B isolation and retained A rows alone are not delivery.',
    'ADR-012 D7': 'Owner approves and installs the interception user CA on a dedicated Android phone and approves the proxy ceremony; also supply an iPhone with an owner-approved full-trust profile. No CA or other app may be installed by this job.',
    'ADR-011 device 9': 'Capture main/WAL/SHM while all three exist, without reading keys; separately authorize a signed release artifact/install and the corresponding inspection on a dedicated target. Missing sidecars and debug-only evidence do not close the full rule.',
    'ADR-011 device 10': 'Supply two physical iPhones and owner-approved encrypted backup/restore plus backup-exclusion file-attribute observations after open/checkpoint/restart.',
    'ADR-011 device 11': 'Owner approves package-only adb backup confirmation and cloud-backup ceremonies, and supplies API-31+ Android hardware plus a second device for actual transfer. No account/backup settings changes are authorized here.',
    'ADR-011 device 12': 'Owner separately approves a dedicated-phone reboot and first unlock, with background sync observations both before and after unlock. This is beyond USB-debugging prompts.',
    'ADR-011 device 13': 'Owner separately approves screen-lock removal/change on a dedicated phone without personal data; record the indeterminate key-loss notice and no crash/plaintext fallback.',
    'ADR-011 device 14': 'Supply a physical Android/API tier or separately reviewed probe that actually distinguishes the obtained key as StrongBox or TEE. API 29 currently reports secure_hardware_unspecified; properties do not supply the missing classification.',
    'ADR-011 device 15': 'Supply approved workflow/thresholds and a same-device plaintext baseline; separately authorize the required release artifact. Measure all seven ADR metrics over at least 10 runs with median/p95, separating StrongBox/TEE where available. Supplementary profile Activity-launch timing is not usable-roster time.',
    'G5.4': 'Supply the school attendance policy and representative portal workflow, retain version-history endpoint proof, and obtain owner approval for attended real-phone 50-learner portal commit measurements with defined thresholds and network. Native fake smoke tests do not replace the portal rule.',
    'G5.6': 'Owner enumerates enabled screens and approves attended TalkBack, 200% scaling/reflow, RTL, reduced-motion and keyboard/assistive-input ceremonies on real hardware. These taps/settings changes are prohibited in this job.',
    'G5.7': 'Owner approves thresholds and attended real sign-in/50-learner portal journeys on representative hardware/adverse network, using Lighthouse or Chrome tracing with device/OS/browser/network/values recorded. Provide a defined adverse-network profile; USB reverse is not an adverse mobile network.',
    'Native TLS lab': 'Provide three authorized local HTTPS lab endpoints with actual invalid-chain/wrong-host/expired faults, reachable using platform trust without a certificate override. Missing-endpoint skips never pass the TLS matrix.',
    'Native target/security matrix': 'Supply actual separately authorized lab root/store/signing observations; never root this owner phone or invent BP_LAB_* defines. Logic-only assertions do not establish those observations.',
}

LABELS = {
    'ADR-012 D1': ['r6-30-d1-d1-login', 'r6-30-d1-d1-restart', 'r6-30-d1-d1-logout', 'r6-31-d1-package-log-scan'],
    'ADR-012 D2': ['r6-70-d2-d2-rotate-kill', 'r6-70-d2-d2-after-kill', 'r6-70-d2-d2-verify'],
    'ADR-012 D3': ['r6-75-d3-seed', 'r6-75-d3-uninstall', 'r6-75-d3-reinstall'],
    'ADR-012 D4': ['r6-21-d4'],
    'ADR-012 D5': ['r6-60-d5-d1-login', 'r6-60-d5-d5-extract'],
    'ADR-012 D6': ['r6-50-d6-d6-a-offline', 'r6-50-d6-d6-b-signin', 'r6-50-d6-d6-a-again'],
    'ADR-011 device 9': ['r6-76-debug-store', 'r6-76a-reject-sidecar-capture', 'r6-76b-debug-store', 'r6-76f-debug-store'],
    'ADR-011 device 14': ['r6-21-d4'],
    'ADR-011 device 15': ['r6-80-build-profile', 'r6-84-profile-measurements', 'r6-85-profile-launch-retry', 'r6-85-profile-status', 'r6-86-profile-final-status', 'r6-86-profile-final-meminfo'],
    'Native TLS lab': ['r6-77-native-tls'],
    'Native target/security matrix': ['r6-78-native-target'],
    'Flow attendance_flow_test.dart': ['r6-40-attendance-flow'],
    'Flow grade_entry_flow_test.dart': ['r6-41-grade_entry-flow'],
    'Flow offline_sync_flow_test.dart': ['r6-42-offline_sync-flow'],
}


def main():
    assert (EV / 'r6-92-final-reverse-t2.txt').exists(), 'finish device execution and cleanup first'
    commands = [json.loads(line) for line in (EV / 'r6-commands.jsonl').read_text().splitlines()]
    by_label = {row['label']: row for row in commands}
    base = json.loads((EV / 'leg-results.json').read_text())
    legs = []
    for original in base['legs']:
        leg = {key: original[key] for key in ['id', 'closing_rule', 'source']}
        name = leg['id']
        leg['can_run_full_rule_with_current_permissions_and_hardware'] = name.startswith('Flow ')
        leg['can_run_permitted_subset_now'] = name in LABELS
        leg['allowed_subset'] = original['can_run_within_current_limits'].replace(' after generation authorization', ' after successful generation (now satisfied)').replace(' needs generation and an installed build', ' needs an installed build').replace(' after generation', ' after successful generation (now satisfied)')
        leg['status'] = 'NOT RUN'
        leg['full_closing_rule_satisfied'] = False
        leg['executions'] = []
        for label in LABELS.get(name, []):
            if label not in by_label:
                continue
            record = by_label[label]
            text = (EV / record['output_file']).read_text()
            status = 'PASS' if record['exit_code'] == 0 and not record['timed_out'] else 'FAIL'
            note = 'Permitted subset/capture only; not full closing-rule approval.'
            if label == 'r6-76-debug-store':
                status = 'FAIL'
                note = 'Rejected capture: exec-out returned cat error text as 66-byte sidecars. Exit 0 did not establish file existence; use the size-checked corrected probe instead.'
            if label == 'r6-76b-debug-store':
                note = 'Rejected absence inference: invoking test directly under run-as failed with Permission denied. The final probe invokes the shell builtin and checks stderr plus remote size.'
            if '/bin/flutter test ' in record['command'] and status == 'PASS':
                assert 'All tests passed!' in text
            if 'd2-rotate-kill' in label and 'provider rotated; SIGKILL before persist' in text:
                status = 'FAIL'
                note = 'EXPECTED PROCESS DEATH: kill-window marker printed and raw exit is 79. This intentional non-zero run is not an exit-0 PASS or an assertion failure; recovery is separate.'
            if label == 'r6-85-profile-launch-retry':
                status = 'NOT RUN'
                note = 'Activity Manager returned Status ok with LaunchState UNKNOWN (-1), WaitTime 82148 and no TotalTime. This does not establish cold-start/usable-screen timing.'
            if name in ['Native TLS lab', 'Native target/security matrix'] and record['exit_code'] == 0:
                status = 'NOT RUN'
                note = 'Logic subset ran; absent lab inputs are existing skipped cases, not a full matrix PASS.'
            leg['executions'].append(dict(label=label, command=record['command'], exit_code=record['exit_code'],
                                          timed_out=record['timed_out'], status=status,
                                          raw_output=record['output_file'], note=note))
        if name.startswith('Flow '):
            leg['status'] = 'PASS' if leg['executions'] and all(x['status'] == 'PASS' for x in leg['executions']) else ('FAIL' if leg['executions'] else 'NOT RUN')
            leg['full_closing_rule_satisfied'] = leg['status'] == 'PASS'
            leg['act_needed'] = ('No additional act for the smoke rule; real API-backed sign-in/50-learner/server-settlement evidence remains separate.' if leg['status'] == 'PASS' else 'Rerun this exact unmodified on-device smoke file in an available build window; the recorded command exceeded the 600-second leg bound before executing tests. Do not infer a root cause from the timeout. Supply a real API-backed journey driver separately.')
        else:
            leg['act_needed'] = ACTS[name]
            if name in ['ADR-012 D2', 'ADR-012 D6']:
                outputs = [(EV / execution['raw_output']).read_text() for execution in leg['executions']]
                if any('o10_delivered=false' in text for text in outputs):
                    leg['status'] = 'FAIL'
                    leg['finding'] = 'The synthetic retained intent was not delivered after the same principal signed in again; no profile RPO disposition was supplied. Other unexercised ceremonies remain NOT RUN.'
        leg['not_executed_commands'] = [label for label in LABELS.get(name, []) if label not in by_label]
        legs.append(leg)
    out = dict(status='partial', observed_head=START, original_product_base='744c0648c6eae4f773729a9765290713aed15eec',
               serial='DRGGAM2872506159', legs=legs,
               command_index='r6-commands.jsonl',
               performance_file='r6-profile-observations.json',
               note='PASS is scoped explicitly; no full ADR, native release, adverse-network or roadmap closure is claimed.')
    (EV / 'r6-leg-results.json').write_text(json.dumps(out, indent=2) + '\n')
    print(f'LEG_INVENTORY: {len(legs)} source-bound rows written to r6-leg-results.json')
    for leg in legs:
        print(f'LEG_RESULT: {leg["id"]} full_rule={leg["status"]}; executed_commands={len(leg["executions"])}')
    for record in commands:
        if '/bin/flutter test ' in record['command']:
            print(f'DEVICE_TEST_EXIT: {record["label"]} exit_code={record["exit_code"]} timed_out={str(record["timed_out"]).lower()}')


if __name__ == '__main__':
    main()
