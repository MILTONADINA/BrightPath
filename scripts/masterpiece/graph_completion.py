"""Setup-only completion replay. Separate review is operator-attested, not signed."""
import hashlib
import json
import re
import uuid
import copy
import os
import stat
from pathlib import Path

from scripts.masterpiece import engineering_graph as graph
from scripts.masterpiece import engineering_graph_runtime as runtime
from scripts.masterpiece import graph_bootstrap as bootstrap
from scripts.masterpiece import graph_handoffs as handoffs
from scripts.masterpiece import graph_scopes as scopes
from scripts.masterpiece import graph_scope_policy as scope_policy
from scripts.masterpiece import graph_repairs as repairs
from scripts.masterpiece import graph_product_tasks as product_tasks
from scripts.masterpiece import graph_chapter_review as chapter_review
from scripts.masterpiece.graph_tasks import CAPTURE_TASK, HARNESS_TASKS, is_harness_task, is_capture_task


def _capture():
    # Ordinary capture evidence needs its runner; legacy recovery imports do not.
    from scripts.masterpiece import graph_blueprint_capture
    return graph_blueprint_capture
from scripts.masterpiece.graph_tasks import SETUP_TASKS

DETECTOR_TASK = 'GRAPH-DETECTOR-COMPAT'
DETECTOR_KIND = 'GRAPH_DETECTOR_COMPLETION_EVIDENCE_V1'


def detector_pins(directory, pins):
    """Capture exact pins from one owned round beneath the private evidence root."""
    directory = runtime.safe_directory(directory)
    if not isinstance(pins, dict) or set(pins) != {'kind', 'profile', 'contract', 'calibration'} or pins['kind'] != DETECTOR_KIND:
        raise graph.GraphError('detector completion requires exact retained evidence pins')
    checked = {}
    round_directory = None
    for label in ('profile', 'contract', 'calibration'):
        item = pins[label]
        if (not isinstance(item, dict) or set(item) != {'path', 'sha256'}
                or not isinstance(item['path'], str) or not isinstance(item['sha256'], str)
                or re.fullmatch(r'[0-9a-f]{64}', item['sha256']) is None):
            raise graph.GraphError('detector completion evidence path/hash is invalid')
        path = Path(item['path'])
        if label == 'profile':
            from scripts.masterpiece import detector_profiles
            if path != graph.ROOT / detector_profiles.CANONICAL_REGISTRY or path.is_symlink():
                raise graph.GraphError('detector profile pin must identify the canonical tracked registry')
        else:
            basename = '_detector-contract.json' if label == 'contract' else '_detector-calibration.json'
            if not path.is_absolute() or path.name != basename or path.parent.parent != directory:
                raise graph.GraphError('detector evidence must use one canonical child round')
            if round_directory is None:
                round_directory = path.parent
                try:
                    info = round_directory.lstat()
                except OSError as error:
                    raise graph.GraphError('detector round is unavailable') from error
                if (not stat.S_ISDIR(info.st_mode) or info.st_uid != os.getuid()
                        or info.st_mode & 0o022 or round_directory.is_symlink()):
                    raise graph.GraphError('detector round must be an owned nonsymlink child of the private store')
            elif path.parent != round_directory:
                raise graph.GraphError('detector contract and calibration must share one round')
            if runtime.checked_file(round_directory, basename) != path:
                raise graph.GraphError('detector evidence path changed')
        checked[label] = {'path': str(path), 'sha256': item['sha256']}
    from scripts.masterpiece import control_plane as canonical
    try:
        for label in ('profile', 'contract', 'calibration'):
            with canonical.RetainedFileCapture(checked[label]['path'], 'detector completion ' + label,
                                              checked[label]['sha256']) as capture:
                if label == 'profile':
                    profile_bytes = capture.bytes
                capture.assert_unchanged(allow_parent_metadata_changes=True)
    except (canonical.ContractError, OSError, ValueError) as error:
        raise graph.GraphError('retained detector evidence is unavailable: ' + str(error)) from error
    return checked, profile_bytes


def detector_evidence(directory, pins):
    """Replay real, passing canonical detector evidence; tests alone cannot admit it."""
    checked, profile_bytes = detector_pins(directory, pins)
    from scripts.masterpiece import control_plane as canonical
    try:
        contract = canonical.validate_detector_execution_contract(
            checked['contract']['path'], checked['contract']['sha256'])
        profile = contract.get('provider_profile')
        if (contract.get('schema_version') != 3 or not isinstance(profile, dict)
                or not isinstance(profile.get('profile_id'), str) or not profile['profile_id']):
            raise graph.GraphError('detector completion requires a reviewed nonempty v3 provider profile')
        if not profile_bytes.endswith(b'\n') or contract.get('reviewed_registry_sha256') != hashlib.sha256(profile_bytes[:-1]).hexdigest():
            raise graph.GraphError('detector contract is not bound to the pinned reviewed registry')
        receipt = canonical.validate_detector_calibration_receipt(
            graph.ROOT, checked['calibration']['path'], checked['calibration']['sha256'],
            expected_detector_execution=contract, require_pass=True, require_current_source=True)
    except (canonical.ContractError, OSError, ValueError, KeyError, TypeError) as error:
        raise graph.GraphError('canonical detector evidence is unavailable: ' + str(error)) from error
    return {'kind': DETECTOR_KIND, **checked, 'profile_id': profile['profile_id'],
            'event_protocol': contract['event_protocol'], 'contract_id': contract['contract_id'],
            'calibration_id': receipt['calibration_id'], 'source': receipt['source']}


HANDLERS = {
    "GRAPH-DASHBOARD": [
        ["test_graph_dashboard.DashboardTests.test_graph_projects_actual_dependencies_without_completion_claim", "test_graph_dashboard.DashboardTests.test_authority_projection_delegates_without_inventing_approval", "test_graph_dashboard.DashboardTests.test_scope_history_exposes_identity_not_raw_change_or_current_approval", "test_graph_dashboard.DashboardTests.test_historical_review_integrity_not_freshness_controls_recorded_label", "test_graph_dashboard.DashboardTests.test_changed_negative_or_partial_review_cannot_be_labelled_positive", "test_graph_dashboard.DashboardTests.test_hash_matched_malformed_review_is_not_positive_in_real_sqlite_history", "test_graph_dashboard.DashboardTests.test_review_groups_never_invent_global_recency_or_evict_other_kind", "test_graph_dashboard.DashboardTests.test_activity_raw_state_and_group_presence_never_imply_verified_running_work"],
        ["test_graph_dashboard.DashboardTests.test_overview_reads_real_store_without_creating_handoff_or_review_tables", "test_graph_dashboard.DashboardTests.test_primary_projection_drops_commands_capsules_and_permission_flags", "test_graph_dashboard.DashboardTests.test_text_is_bounded_and_redacts_private_paths_without_treating_html_as_markup", "test_graph_dashboard.DashboardTests.test_fixed_local_http_process_security_and_freshness_checks", "test_graph_dashboard.DashboardTests.test_activity_is_bounded_recorded_data_without_replay_lease_or_approval", "test_graph_dashboard.DashboardTests.test_activity_missing_partial_or_malformed_storage_fails_without_initialization", "test_graph_dashboard.DashboardTests.test_activity_handoff_payload_is_unvalidated_bounded_and_never_exposed"],
        ["test_graph_dashboard.DashboardTests.test_changed_control_snapshot_refuses_mixed_observation", "test_graph_dashboard.DashboardTests.test_changed_source_binding_refuses_mixed_observation", "test_graph_dashboard.DashboardTests.test_overview_check_binding_must_match_outer_observation", "test_graph_dashboard.DashboardTests.test_missing_storage_is_unavailable_without_initialization", "test_graph_dashboard.DashboardTests.test_history_limits_are_explicit_and_newest_first", "test_graph_dashboard.DashboardTests.test_duration_requires_terminal_hash_matched_log_not_file_age", "test_graph_dashboard.DashboardTests.test_unknown_mode_is_refused_without_dispatch", "test_graph_dashboard.DashboardTests.test_node_admission_survives_fixed_worker_path_without_widening_it", "test_graph_dashboard.DashboardTests.test_toolchain_cache_requires_unchanged_os_witnesses", "test_graph_dashboard.DashboardTests.test_real_toolchain_cache_replays_inputs_without_relaunching_node", "test_graph_dashboard.DashboardTests.test_killed_node_cannot_hide_live_chromium_from_runtime_fence"],
        ["test_graph_dashboard.DashboardTests.test_built_chromium_rendering_and_adverse_states", "test_graph_completion.CompletionTests.test_dashboard_fixed_handler_requires_each_case", "test_graph_completion.CompletionTests.test_dashboard_completion_requires_explicit_release_to_c", "test_graph_completion.CompletionTests.test_dashboard_stale_review_does_not_advance", "test_graph_completion.CompletionTests.test_dashboard_rejected_review_does_not_advance", "test_graph_completion.CompletionTests.test_dashboard_has_no_self_prerequisite_or_bootstrap_extension"],
    ],
    "GRAPH-COMPLETION": [
        ["test_graph_completion.CompletionTests.test_current_review_admits_only_named_task", "test_graph_completion.CompletionTests.test_self_completion_does_not_require_its_own_receipt", "test_graph_completion.CompletionTests.test_missing_typed_test_or_scope_evidence_refuses_prose", "test_graph_completion.CompletionTests.test_one_arbitrary_passing_case_cannot_cover_every_criterion"],
        ["test_graph_completion.CompletionTests.test_changed_source_or_attempt_revokes_review", "test_graph_completion.CompletionTests.test_changed_implementation_history_revokes_review", "test_graph_completion.CompletionTests.test_changed_prerequisite_receipt_revokes_completion", "test_graph_completion.CompletionInputBindingTests.test_declared_non_python_inputs_and_absence_are_bound", "test_graph_completion.CompletionTests.test_late_context_checkpoint_revokes_observation", "test_graph_completion.CompletionTests.test_late_bootstrap_checkpoint_revokes_observation", "test_graph_completion.CompletionTests.test_terminal_source_checkpoint_revokes_observation", "test_graph_bootstrap.BootstrapTests.test_terminal_binding_checkpoint_revokes_bootstrap"],
        ["test_graph_completion.CompletionTests.test_descendant_can_renew_predecessor_without_own_prerequisites", "test_graph_completion.CompletionTests.test_rejected_latest_never_falls_back_to_old_acceptance", "test_graph_completion.CompletionTests.test_new_origin_checkpoint_revokes_but_explicit_release_preserves"],
        ["test_graph_completion.CompletionTests.test_self_review_bad_sequence_and_unknown_target_refuse", "test_graph_completion.CompletionTests.test_new_successor_finding_revokes_predecessor", "test_graph_completion.CompletionTests.test_sibling_cannot_borrow_renewal_authority", "test_graph_completion.CompletionTests.test_controller_requires_release_then_selects_successor", "test_graph_completion.CompletionTests.test_controller_returns_to_stale_completion_before_successor", "test_graph_controller.ControllerTests.test_late_handoff_checkpoint_refuses_mixed_primary_selection", "test_graph_controller.ControllerTests.test_late_completion_checkpoint_refuses_stale_bootstrap_aggregate", "test_graph_controller.ControllerTests.test_terminal_source_replay_checkpoint_refuses_primary_selection"],
    ],
    "GRAPH-ADMISSION": [
        ["test_graph_scopes.ScopeTests.test_review_activates_exact_engineering_scope_not_task_completion", "test_graph_scopes.ScopeTests.test_dirty_preservation_needs_separate_exact_assessment"],
        ["test_graph_scopes.ScopeTests.test_outside_changes_revoke_active_scope_without_restoring_files", "test_graph_scopes.ScopeTests.test_replayed_prerequisite_revocation_removes_write_authority"],
        ["test_graph_scopes.RepairScopeTests.test_two_failed_repairs_keep_causal_lineage_and_never_complete", "test_graph_scopes.RepairScopeTests.test_primary_admits_reviewed_repair_without_ordinary_resume_or_completion"],
        ["test_graph_scopes.RepairScopeTests.test_invalid_graph_recovery_preserves_origin", "test_graph_scopes.RepairScopeTests.test_partial_application_recovery_preserves_unrelated_changes"],
    ],
    "GRAPH-EXECUTION": [["test_graph_execution.ExecutionTests." + name] for name in (
        "test_real_joined_attempt", "test_interrupted_execution_preserves_identity", "test_lost_ack_and_duplicate_dispatch", "test_live_descendants_block_retry")],
    "GRAPH-INTEGRATION": [["test_graph_integration.IntegrationTests." + name] for name in (
        "test_real_spec_to_successor_path", "test_missing_and_stale_evidence_refuse", "test_failed_change_repair_and_resume", "test_no_product_or_sweep_escalation")],
    "GRAPH-TOOL-PARITY": [["test_graph_integration.ToolParityTests." + name] for name in (
        "test_all_adapters_use_primary_graph", "test_adapter_cannot_redefine_completion", "test_cross_tool_handoff_resume", "test_ci_enforces_common_contract")],
}

# Fixed evidence routing, never runtime discovery: removing a required test
# must revoke admission rather than shrink the accepted case inventory.
HANDLERS['GRAPH-TOOL-PARITY'][3].extend(
    'test_graph_integration.CiGraphContractTests.' + name for name in (
        'test_recipe_uses_primary_fixed_checks_and_requires_current_receipts',
        'test_recipe_rejects_skips_partial_viewer_stale_and_missing_evidence',
    ))
HANDLERS['GRAPH-COMPLETION'][3].extend('test_graph_authorities.BlueprintEvidenceDigestTests.' + name for name in (
    'test_real_matrix_authorizes_evidence_not_receipt_envelope',
    'test_missing_or_substituted_authorized_evidence_cannot_use_envelope',
))
HANDLERS['GRAPH-DASHBOARD'][2].extend('test_graph_scopes.FailureReportViewerTests.' + name for name in (
    "test_runtime_test_failure_keeps_successful_viewer_proof",
    "test_viewer_only_failure_is_adverse_even_when_every_test_passed",
    "test_missing_or_malformed_viewer_proof_is_not_a_repair_shortcut",
    "test_projection_cannot_smuggle_runtime_viewer_fields",
    "test_failed_report_still_requires_exact_source_hash_and_nonzero_exit",
))
HANDLERS['GRAPH-COMPLETION'][3].extend('test_graph_authorities.' + name for name in (
    "PathBoundaryTests.test_explicit_input_is_normalized_before_private_directory_validation",
    "PathBoundaryTests.test_repository_root_filesystem_root_and_missing_paths_are_refused",
    "PathBoundaryTests.test_retained_path_cannot_silently_renormalize_after_substitution",
    "PathBoundaryTests.test_missing_or_unsafe_retained_private_directory_refuses",
    "ReferenceConnectionTests.test_existing_read_snapshot_is_reused_without_nested_begin",
    "ReferenceConnectionTests.test_caller_write_transaction_is_neither_committed_nor_rolled_back",
    "ReferenceConnectionTests.test_owned_snapshot_is_closed_after_absence_and_partial_schema_failure",
    "ReferenceTests.test_explicit_next_assign_resume_and_scope_eligibility_replay",
    "ReferenceTests.test_released_reference_survives_no_open_handoff_and_reassignment",
    "ReferenceTests.test_legacy_handoff_is_readable_and_does_not_invent_reference",
    "ReferenceTests.test_latest_malformed_explicit_reference_never_falls_back",
    "ReferenceTests.test_changed_receipt_is_blocked_before_reconciliation_without_fallback",
    "ReferenceTests.test_changed_raw_file_or_current_source_is_replayed_and_blocked",
    "ReferenceTests.test_explicit_rebind_can_replace_a_stale_digest",
    "ReferenceTests.test_latest_rebound_legacy_absence_keeps_last_explicit_reference",
    "ReferenceTests.test_latest_legacy_handoff_does_not_erase_released_explicit_reference",
    "ReferenceTests.test_hash_tampering_in_released_history_refuses_even_explicit_override",
    "ReferenceTests.test_orphaned_open_history_cannot_be_hidden_by_cursor",
    "ReferenceTests.test_unexpected_tables_never_supply_reference_or_execute_sql",
    "ReferenceTests.test_partial_handoff_schema_refuses_without_initialization",
    "ReferenceTests.test_no_handoff_tables_is_read_only_and_requires_reference",
    "ReferenceTests.test_terminal_control_drift_refuses_selection",
    "ReferenceTests.test_terminal_source_drift_refuses_selection",
    "ReferenceTests.test_owner_gate_product_and_sweep_authority_are_unchanged",
    "ReferenceTests.test_wrong_scope_owner_target_remains_rejected",
    "ReferenceTests.test_semantic_dependent_scope_request_replay_resume_then_revocation",
    "ReferenceTests.test_stale_newest_released_reference_never_uses_older_valid_round",
    "ReferenceTests.test_valid_rebound_without_explicit_round_inherits_same_pin",
    "ReferenceTests.test_wrong_rebind_owner_still_refuses",
    "ReferenceTests.test_live_execution_precedence_does_not_replay_or_initialize_reference",
))
HANDLERS['GRAPH-COMPLETION'][3].extend('test_graph_authorities.AuthorityCompositionTests.' + name for name in (
    'test_semantic_gate_requires_both_canonical_proof_and_completed_blueprint_package',
    'test_missing_task_or_canonical_proof_cannot_be_filled_by_graph_flags',
    'test_owner_gate_and_changed_graph_remain_unavailable',
    'test_duplicates_and_unregistered_gate_projections_are_refused',
    'test_review_reference_source_is_bound_into_graph_impact',
))
HANDLERS['GRAPH-COMPLETION'][3].append(
    'test_graph_controller.ControllerTests.test_primary_combines_canonical_proof_with_completed_blueprint_prerequisites')
HANDLERS['GRAPH-COMPLETION'][1].extend('test_graph_completion.CompletionSnapshotTests.' + name for name in (
    'test_snapshot_shared_inputs_once_and_independent_task_outputs',
    'test_snapshot_bundle_has_one_direct_finding_recovery_and_two_scope_reads',
    'test_scope_requests_are_indexed_once_then_parsed_only_for_their_target',
    'test_scope_index_cannot_reassign_a_receipt_to_another_target',
    'test_scope_index_refuses_malformed_task_before_publishing_bundle',
    'test_repeated_snapshot_and_public_history_are_fresh',
    'test_public_history_reads_fresh_inputs_independently',
    'test_shared_graph_error_retries_on_next_task_but_task_error_keeps_bundle',
    'test_empty_handlers_is_lazy',
    'test_non_graph_input_error_propagates_and_connection_is_cleaned_up',
    'test_unrelated_corrupt_scope_refuses_history_without_fabricating_success',
    'test_concurrent_commit_is_seen_by_next_snapshot',
))
HANDLERS['GRAPH-DASHBOARD'][2].extend('test_graph_dashboard.StorageModeTests.' + name for name in (
    'test_pre_intent_history_artifact_drift_refuses_publication',
    'test_pre_switch_authorization_artifact_drift_refuses_switch',
    'test_post_switch_authorization_artifact_drift_refuses_result',
    'test_historical_ack_owner_artifact_drift_refuses_result',
    'test_completed_result_reuse_preserves_later_legitimate_evidence',
    'test_completed_result_reuse_rechecks_authority_after_history',
))
HANDLERS['GRAPH-DASHBOARD'][2].append(
    'test_graph_handoffs.HandoffTests.test_release_between_cursor_and_record_reads_uses_one_consistent_snapshot')
HANDLERS['GRAPH-DASHBOARD'][2].extend('test_graph_execution.ExecutionTests.' + name for name in (
    'test_scope_inventory_once_per_snapshot_and_public_observer_is_independent',
    'test_scope_inventory_is_lazy_and_base_validation_stays_first',
    'test_scope_inventory_rejects_unrelated_corruption_and_each_base_mismatch',
    'test_scope_inventory_preserves_first_match_and_rejected_review',
    'test_scope_inventory_concurrent_change_is_visible_on_next_snapshot',
    'test_scope_inventory_joined_history_keeps_recovery_validation_independent',
    'test_recovery_validation_once_per_record_snapshot_not_per_join',
    'test_recovery_snapshot_preserves_mapping_refusals_and_exact_first_row',
    'test_records_owns_only_its_implicit_snapshot_and_validates_legacy_lazily',
    'test_records_snapshot_exception_releases_only_owned_transaction',
    'test_records_snapshot_concurrent_commit_is_seen_only_next_invocation',
))
HANDLERS['GRAPH-DASHBOARD'][2].extend('test_graph_dashboard.SQLiteEngineIdentityTests.' + name for name in (
    'test_actual_engine_capture',
    'test_engine_change_invalidates_check_binding',
    'test_binary_change_changes_identity_and_preserves_mode_bits',
    'test_binary_read_is_bounded_and_midread_change_refuses',
    'test_terminal_engine_file_change_refuses',
    'test_missing_loader_refuses_without_fallback',
))
HANDLERS['GRAPH-DASHBOARD'][0].append(
    'test_graph_dashboard.DashboardTests.test_authority_early_branch_keeps_unobserved_components_explicit')
HANDLERS['GRAPH-DASHBOARD'][0].append(
    'test_graph_dashboard.DashboardTests.test_authority_projection_cannot_escape_failed_terminal_witness')
HANDLERS['GRAPH-DASHBOARD'][0].append(
    'test_graph_agent_topology.AgentTopologyTests.test_reconciliation_task_parallelizes_analysis_but_serializes_source_writes')
HANDLERS['GRAPH-DASHBOARD'][1].append(
    'test_graph_agent_topology.AgentTopologyTests.test_unknown_selected_node_refuses_instead_of_falling_back')
HANDLERS['GRAPH-DASHBOARD'][2].extend([
    'test_graph_agent_topology.AgentTopologyTests.test_declares_astra_and_distinct_luna_roles_without_live_claims',
    'test_graph_agent_topology.AgentTopologyTests.test_candidate_requirement_and_owner_nodes_never_receive_a_writer_lane',
])
HANDLERS['GRAPH-DASHBOARD'][1].extend('test_graph_dashboard.StorageModeTests.' + name for name in (
    'test_checkpoint_refuses_legacy_wrong_owner_and_live_group',
    'test_checkpoint_refuses_unsafe_sidecars_without_repairing_them',
    'test_storage_transition_rejects_invalid_sequence_without_publication',
    'test_empty_publication_target_is_refused_not_replaced',
    'test_unpublished_stage_is_retained_without_becoming_authority',
    'test_legacy_delete_observation_does_not_initialize_storage_records',
    'test_unreceipted_wal_is_visible_but_not_admitted_to_ordinary_access',
    'test_malformed_or_unsafe_storage_records_refuse_without_repair',
    'test_real_missing_scope_cannot_be_bypassed_by_storage_recovery',
    'test_primary_storage_commands_refuse_unknown_execution_without_initializing_state',
    'test_unsupported_engine_refuses_before_intent_or_mode_change',
    'test_coherent_records_cannot_name_nonexistent_historical_authority',
))
HANDLERS['GRAPH-DASHBOARD'][2].extend('test_graph_dashboard.StorageModeTests.' + name for name in (
    'test_checkpoint_rejects_artifact_changed_during_terminal_history',
    'test_storage_pressure_preserves_terminal_writes_and_explicit_checkpoint_recovery',
    'test_transition_preserves_logical_evidence_and_reuses_acknowledgement',
    'test_each_interruption_reconciles_same_intent_without_source_reapplication',
    'test_pending_transition_rejects_changed_logical_evidence',
    'test_held_reader_refuses_migration_then_same_intent_can_reconcile',
    'test_wal_reader_snapshot_coexists_with_leased_writer_commit',
    'test_publication_interruption_does_not_strand_same_intent_recovery',
    'test_after_intent_authority_revocation_refuses_before_mode_switch',
    'test_late_history_authority_change_refuses_result_publication',
    'test_acknowledgement_rejects_artifact_changed_during_history_replay',
    'test_pending_delete_reconciliation_cannot_borrow_historical_source',
    'test_after_intent_evidence_drift_refuses_before_mode_switch',
))
HANDLERS['GRAPH-DASHBOARD'][3].append(
    'test_graph_dashboard.StorageModeTests.test_real_closed_scope_transition_and_concurrent_canonical_checkpoint')
HANDLERS['GRAPH-DASHBOARD'][2].extend('test_graph_dashboard.RecoverySnapshotBoundaryTests.' + name for name in (
    'test_initial_and_terminal_generation_validation',
    'test_standalone_admission_validates_once',
    'test_legacy_mapping_absence_remains_supported',
    'test_missing_or_orphan_or_unknown_mapping_refuses',
    'test_duplicate_mapping_preserves_first_row_behavior',
    'test_attempt_commit_during_artifact_validation_refuses_and_next_call_sees_it',
    'test_mapping_corruption_during_artifact_validation_refuses',
    'test_corrupt_artifact_cannot_earn_pass',
    'test_artifact_mutation_inside_terminal_history_replay_refuses',
    'test_running_and_failed_states_are_preserved',
    'test_process_appearing_during_terminal_replay_refuses',
    'test_fifo_substitution_at_terminal_open_is_nonblocking_and_refused',
    'test_discovery_drift_cannot_earn_pass',
    'test_live_group_cannot_earn_pass',
))
HANDLERS['GRAPH-DASHBOARD'][2].extend([
    'test_engineering_graph_runtime.RuntimeTests.test_observer_releases_writer_lease_before_projection',
    'test_engineering_graph_runtime.ReportTests.test_runtime_report_requires_live_viewer_coexistence_receipt',
    'test_graph_dashboard.DashboardTests.test_overview_releases_writer_lease_before_projection',
    'test_engineering_graph_runtime.RuntimeTests.test_runner_failure_diagnostics_distinguish_real_subprocess_boundaries',
    'test_engineering_graph_runtime.OwnedWorkerCleanupTests.test_term_resistant_descendant_is_killed_before_leader_is_reaped',
    'test_engineering_graph_runtime.OwnedWorkerCleanupTests.test_reaped_worker_never_authorizes_group_signals',
    'test_engineering_graph_runtime.OwnedWorkerCleanupTests.test_wrong_or_enclosing_group_cannot_be_signalled',
    'test_engineering_graph_runtime.OwnedWorkerCleanupTests.test_escalation_does_not_poll_or_reap_between_signals',
    'test_engineering_graph_runtime.OwnedWorkerCleanupTests.test_interrupt_during_grace_still_escalates_and_reaps',
    'test_engineering_graph_runtime.WorkerFinalizationTests.test_viewer_is_finalized_on_start_or_suite_interruption',
    'test_engineering_graph_runtime.WorkerFinalizationTests.test_cleanup_failure_cannot_replace_primary_interruption',
    'test_engineering_graph_runtime.WorkerFinalizationTests.test_cleanup_failure_cannot_return_successful_suite',
    'test_engineering_graph_runtime.WorkerFinalizationTests.test_broken_cleanup_diagnostics_cannot_replace_primary_interruption',
])

HANDLERS["GRAPH-COMPLETION"][1].extend([
    "test_graph_completion.CompletionRecoveryTests.test_reconciled_diverged_history_preserves_original_and_later_work",
    "test_graph_completion.CompletionRecoveryTests.test_partial_inverse_chain_only_reconciles_its_exact_records",
    "test_graph_completion.CompletionRecoveryTests.test_inverse_and_restored_root_never_supply_criterion_implementation",
    "test_graph_completion.CompletionRecoveryTests.test_missing_or_substituted_restoration_proof_refuses_consumer",
    "test_graph_completion.CompletionRecoveryTests.test_recovery_of_failed_repair_does_not_restore_earlier_origin_success",
    "test_graph_completion.CompletionTests.test_changed_recovery_history_refuses_pending_import",
    "test_graph_completion.CompletionTests.test_terminal_reconciliation_change_revokes_completion",
    "test_graph_completion.CompletionTests.test_legacy_review_is_historical_only_never_current_admission",
    "test_graph_scopes.RepairScopeTests.test_recovery_epoch_requires_fresh_run_even_with_identical_source",
    "test_graph_scopes.RepairScopeTests.test_recovery_epoch_mapping_missing_or_unknown_refuses",
    "test_graph_scopes.RepairScopeTests.test_recovery_generation_change_during_worker_refuses_admission",
])
HANDLERS['GRAPH-COMPLETION'][3].extend('test_graph_completion.ReconciliationTargetsTests.' + name for name in (
    'test_complete_registry_includes_reconciliation_with_separate_bootstrap',
    'test_incomplete_registry_never_opens_reconciliation',
    'test_setup_only_observation_does_not_open_reconciliation',
    'test_target_visibility_does_not_approve_candidates_or_setup',
))
HANDLERS['GRAPH-ADMISSION'][0].extend('test_graph_product_execution.SpecificationLifecycle.' + name for name in (
    'test_pending_specification_full_lifecycle_never_unlocks_parent_or_product_semantics',
    'test_document_scope_cannot_borrow_product_tag_authority_or_self_review',
))

HANDLERS['GRAPH-INTEGRATION'][0].append('test_graph_product_execution.SurfaceLifecycle.test_each_surface_full_lifecycle_and_external_proof_refusal')

HANDLERS['GRAPH-ADMISSION'][3].extend('test_graph_scopes.TaskCatalogueScopeTests.' + name for name in (
    'test_frozen_plan_support_is_exact_tasks_only_and_needs_declaration',
    'test_mixed_namespace_modules_preserve_exact_inverse_and_refuse_undeclared_plan',
))

EXCLUSIONS = ["product-approval", "blueprint-approval", "implementation-permission",
              "sweep-qualification", "production-release", "authenticated-reviewer-identity"]
for index, group in enumerate(product_tasks.CASE_GROUPS):
    HANDLERS['GRAPH-COMPLETION'][index].extend(
        case for case in group if case.startswith('test_graph_completion.ReadOnlyChapterTests.'))
for group, names in enumerate((
    ('test_public_declaration_admission_application_checks_completion_next',
     'test_closed_variants_and_pending_requirements_cannot_borrow_authority'),
    ('test_rejected_owner_stale_pending_requirements_and_recipe_refuse',
     'test_terminal_revocation_before_first_publication_preserves_baseline'),
    ('test_exact_case_artifact_and_failed_attempt_cannot_complete',
     'test_typed_product_descendant_renews_only_actual_bootstrap_ancestry'),
    ('test_partial_inverse_preserves_outside_and_original_git',
     'test_case_parser_rejects_skipped_partial_duplicate_and_missing_case'),
)):
    HANDLERS['GRAPH-ADMISSION'][group].extend('test_graph_product_execution.ProductIntegration.' + name for name in names)
for group, names in enumerate((
    ('test_specification_dispatch_parse_replay', 'test_actual_canonical_specification_structure_and_catalogue',
     'test_specification_scope_uses_declared_d1_namespace', 'test_closed_recipe_protected_and_d1_mixing_refuse'),
    ('test_portal_dispatch_parse_replay', 'test_marketing_dispatch_parse_replay',
     'test_native_and_sdk_generation_dispatch_parse_replay', 'test_shared_consumer_generation_dispatch_parse_replay',
     'test_sdk_contract_checks_dispatch_and_protected_publication_refuses', 'test_multisurface_dispatch_parse_replay'),
    ('test_migration_dispatch_parse_replay', 'test_completion_requires_independent_per_ac_adequacy_and_external_evidence',
     'test_external_device_and_offline_capture_replay_and_refusals', 'test_external_migration_recovery_capture_replay_and_refusals'),
    ('test_parsers_skip_partial_duplicate_wrong_source_and_expected_failures',
     'test_fixed_verification_sources_bind_undeclared_contracts', 'test_fixed_child_inherits_execution_lease',
     'test_every_enabled_recipe_refuses_missing_tools_before_launch',
     'test_interrupted_provider_publication_preserves_recovery_imports',
     'test_pipeline_registry_and_criteria_cover_every_canonical_case'),
)):
    HANDLERS['GRAPH-ADMISSION'][group].extend('test_graph_product_execution.SurfaceRecipes.' + name for name in names)
REQUEST_FIELDS = {"id", "task", "reviewer", "owner", "handoff", "seq", "head_sha",
                  "graph_sha256", "binding", "attempts", "criteria", "tests", "trace",
                  "prerequisites", "scopes", "findings", "exclusions"}
RESPONSE_FIELDS = {"request_id", "request_sha256", "reviewer", "binding", "criteria",
                   "findings", "in_scope_limitations", "exclusions"}


HANDLERS['GRAPH-ADMISSION'][0].extend([
    'test_graph_product_compact.CompactProductTests.test_roundtrip_and_actual_paired_unpaired_validation',
    'test_graph_product_compact.CompactProductTests.test_authority_hash_scope_recipe_and_duplicate_ac_still_refuse',
    'test_graph_product_compact.CompactProductTests.test_invalid_and_ambiguous_table_references_refuse',
    'test_graph_product_compact.CompactProductTests.test_hostile_amplification_is_refused_before_full_expansion',
    'test_graph_product_compact.CompactProductTests.test_oversized_input_refuses_before_table_walk',
    'test_graph_product_compact.CompactProductTests.test_repeated_ac_object_syntax_is_charged_before_materialization',
    'test_graph_product_compact.CompactProductTests.test_fresh_process_missing_helper_preserves_v1_and_refuses_v2',
])

HANDLERS['GRAPH-ADMISSION'][0].extend([
    'test_graph_generated.GeneratedLifecycle.test_generated_same_scope_review_publication_joined_checks_and_exact_large_inverse',
    'test_graph_generated.GeneratedLifecycle.test_real_owned_worker_handshake_and_inherited_lease',
    'test_graph_generated.GeneratedLifecycle.test_manual_forged_stale_failed_origin_and_unknown_outputs_refuse',
    'test_graph_generated.GeneratedLifecycle.test_generator_escape_refuses_before_any_canonical_change',
    'test_graph_generated.GeneratedContractTests.test_missing_tools_and_ordinary_protected_names_remain_closed',
])

HANDLERS['GRAPH-ADMISSION'][0].extend([
    'test_graph_product_generated.GeneratedDeclarationTests.test_generated_roundtrip_scope_and_both_source_binding_paths',
    'test_graph_product_generated.GeneratedDeclarationTests.test_generated_wrong_phase_recipe_authority_and_shape_refuse',
    'test_graph_product_generated.GeneratedDeclarationTests.test_generated_catalogue_namespace_duplicates_types_and_aliases_refuse',
    'test_graph_product_generated.GeneratedDeclarationTests.test_generated_expansion_exact_size_limit_and_invalid_reference',
    'test_graph_product_generated.GeneratedDeclarationTests.test_only_two_exact_extensionless_metadata_paths_bind',
    'test_graph_generated.GeneratedLifecycle.test_timeout_cleans_only_owned_unreaped_worker_and_descendant',
    'test_graph_generated.GeneratedLifecycle.test_exiting_owned_worker_kills_remaining_descendants_before_reap',
    'test_graph_generated.GeneratedLifecycle.test_intent_failure_cannot_strand_an_attempt_or_launch_worker',
    'test_graph_generated.GeneratedLifecycle.test_fresh_parent_death_before_and_after_ack_has_no_generation_effect',
    'test_graph_generated.GeneratedReaderTests.test_fifo_symlink_hardlink_and_size_substitution_refuse_without_blocking',
])

HANDLERS['GRAPH-ADMISSION'][2].append('test_graph_product_execution.ProductIntegration.test_product_timeout_uses_owned_cleanup_and_cannot_complete')

HARNESS_KIND = 'CANONICAL_HARNESS_COMPLETION_V1'
AGENT_KIND = 'GRAPH_GE_AGENT_COMPLETION_V1'
HANDLERS['H1-HARNESS'] = [
    ['test_graph_completion.HarnessCompletionTests.test_harness_completion_requires_actual_owned_subject'],
    ['test_graph_completion.HarnessCompletionTests.test_h1_requires_all_nine_independent_native_dispositions'],
    ['test_graph_execution.LifecycleProcessTests.test_owned_child_waits_for_actual_parent_acknowledgement'],
    ['test_graph_controller.LifecycleBoundaryTests.test_closed_harness_routes_never_expand_setup_or_owner_authority'],
]
HANDLERS['H2-LAUNCHER-RECOVERY'] = [
    ['test_graph_completion.HarnessCompletionTests.test_harness_completion_requires_actual_owned_subject'],
    ['test_graph_controller.LifecycleBoundaryTests.test_proof_inputs_and_predecessor_never_supply_terminal_authority'],
    ['test_graph_execution.LifecycleProcessTests.test_owned_child_waits_for_actual_parent_acknowledgement'],
    ['test_graph_completion.HarnessCompletionTests.test_h2_cannot_import_h1_or_generic_pass'],
]
HANDLERS['GRAPH-PR-PUBLICATION'] = [
    ['test_graph_git_publication.PublicationTests.test_protected_branch_dirty_and_stale_dev_refuse_before_reservation',
     'test_graph_git_publication.PublicationTests.test_out_of_scope_and_changed_reviewed_bytes_refuse_before_commit',
     'test_graph_git_publication.PublicationTests.test_manifest_policy_allows_only_exact_declared_contract_path',
     'test_graph_git_publication.ScopeBindingTests.test_scope_request_must_match_reserved_owner_handoff_sequence_and_head',
     'test_graph_git_publication.ScopeBindingTests.test_manifest_scope_requires_independent_exact_bytes_before_write_and_closed_application_after',
     'test_graph_git_publication.ManifestContractTests.test_full_v3_shape_clause_failure_hosted_claims_and_lifecycle_are_prevalidated',
     'test_graph_git_publication.HostedApiTests.test_protected_branch_push_is_refused_at_git_boundary'],
    ['test_graph_git_publication.PublicationTests.test_lost_local_reservation_and_commit_ack_reconcile_exact_ref',
     'test_graph_git_publication.PublicationTests.test_reserving_reconcile_rechecks_handoff_graph_source_and_base_before_branch_switch',
     'test_graph_git_publication.PublicationTests.test_no_effect_local_commit_intent_reconciles_to_retry',
     'test_graph_git_publication.PublicationTests.test_installed_local_commit_reconciliation_rechecks_owner_before_reset',
     'test_graph_git_publication.PublicationTests.test_installed_local_commit_reconciliation_preserves_user_staging',
     'test_graph_git_publication.PublicationTests.test_lost_push_ack_requires_read_reconciliation_and_never_repushes',
     'test_graph_git_publication.PublicationTests.test_failed_push_read_settles_old_head_before_explicit_retry',
     'test_graph_git_publication.PublicationTests.test_lost_pr_ack_observes_same_owned_draft_without_duplicate_create'],
    ['test_graph_git_publication.PublicationTests.test_planned_mutation_and_proof_blob_cannot_be_substituted',
     'test_graph_git_publication.HostedApiTests.test_hosted_red_requires_exact_pr_association_and_fingerprint',
     'test_graph_git_publication.RealGitCommitTests.test_alternate_index_commit_preserves_exact_setup_then_green_paths'],
    ['test_graph_git_publication.PublicationTests.test_red_green_attestation_requires_hosted_runs_and_reports_exact_draft',
     'test_graph_git_publication.PublicationTests.test_existing_v3_manifest_updates_and_disk_tampering_refuses',
     'test_graph_git_publication.PublicationTests.test_recovery_generation_change_revokes_push_before_remote_write',
     'test_graph_git_publication.PublicationTests.test_changed_handoff_owner_or_source_refuses_before_remote_write',
     'test_graph_git_publication.PublicationTests.test_uncertain_remote_ack_cannot_reconcile_after_handoff_change',
     'test_graph_git_publication.PublicationTests.test_remote_mutations_hold_graph_lease_through_remote_call',
     'test_graph_git_publication.PublicationTests.test_remote_expected_ref_race_cannot_take_over_branch',
     'test_graph_git_publication.PublicationTests.test_green_push_requires_one_exact_owned_draft_before_write_and_ack',
     'test_graph_git_publication.PublicationTests.test_uncertain_attestation_write_replays_reviewed_application_and_current_controls',
     'test_graph_git_publication.TrackedCommandTests.test_elapsed_progress_does_not_abort_or_repeat_command',
     'test_graph_git_publication.TrackedCommandTests.test_cancellation_terminates_child_and_preserves_caller_journal',
     'test_graph_git_publication.HostedApiTests.test_final_hosted_checks_require_every_context_and_exact_pr_suite',
     'test_graph_git_publication.HostedApiTests.test_pr_contract_is_dedicated_app_commit_status',
     'test_graph_git_publication.PublicationTests.test_foreign_draft_and_diverged_remote_head_refuse'],
]
HANDLERS[DETECTOR_TASK] = [
    ['test_detector_contract.DetectorProviderProfileCandidateTests.test_profile_requires_exact_reviewed_registry_entry',
     'test_detector_contract.DetectorProviderProfileCandidateTests.test_profile_refuses_protocol_argv_and_auth_environment_drift',
     'test_detector_contract.DetectorProviderProfileCandidateTests.test_preflight_binds_exact_version_and_requires_headless_auth'],
    ['test_detector_contract.DetectorDynamicExecutionContractTests.test_v3_contract_creation_and_strict_replay_use_exact_profile',
     'test_detector_contract.DetectorDynamicExecutionContractTests.test_v3_contract_refuses_changed_profile_and_unreviewed_version',
     'test_detector_contract.DetectorDynamicExecutionContractTests.test_retained_version_keeps_v2_default_with_explicit_v3_option'],
    ['test_detector_contract.DetectorDynamicExecutionContractTests.test_v3_calibration_event_can_materialize_and_replay',
     'test_detector_contract.DetectorDynamicExecutionContractTests.test_v3_contract_enters_canonical_run_plan_with_exact_binding',
     'test_graph_completion.DetectorCompletionEvidenceTests.test_missing_profile_or_calibration_refuses'],
    ['test_graph_completion.DetectorCompletionEvidenceTests.test_receipt_pins_and_canonical_replay_are_mandatory',
     'test_graph_completion.DetectorCompletionEvidenceTests.test_real_nested_round_replays_relative_journal',
     'test_graph_completion.DetectorCompletionEvidenceTests.test_noncanonical_or_linked_round_refuses',
     'test_graph_completion.DetectorCompletionEvidenceTests.test_review_binds_exact_detector_evidence',
     'test_graph_completion.DetectorCompletionEvidenceTests.test_declared_tests_cannot_authorize_without_live_receipt'],
]
HANDLERS['GRAPH-AGENT-LAUNCH'] = [
    ['test_graph_ge_bridge.GraphEngineeringBridgeTests.test_selected_task_and_exact_paths_are_frozen',
     'test_graph_ge_bridge.GraphEngineeringBridgeTests.test_out_of_scope_isolated_patch_never_becomes_brightpath_proposal',
     'test_graph_ge_bridge.GraphEngineeringBridgeTests.test_capture_reads_materialized_links_as_their_git_entry',
     'test_graph_ge_bridge.GeWorkspaceCaptureTests.test_links_git_writes_as_files_are_not_worker_changes',
     'test_graph_ge_bridge.GeWorkspaceCaptureTests.test_materialized_link_equivalence_is_exact'],
    ['test_graph_ge_bridge.GraphEngineeringBridgeTests.test_dual_request_exports_only_bounded_operational_state',
     'test_graph_ge_bridge.GraphEngineeringBridgeTests.test_two_distinct_real_typed_observations_are_required',
     'test_graph_ge_bridge.GraphEngineeringBridgeTests.test_dual_preflight_binds_exact_scope_without_exporting_paths',
     'test_graph_ge_bridge.GraphEngineeringBridgeTests.test_private_worker_brief_binds_selection_and_stays_out_of_jev',
     'test_graph_ge_bridge.GraphEngineeringBridgeTests.test_worker_instruction_bound_admits_a_specified_task_and_its_brief',
     'test_graph_ge_bridge.GraphEngineeringBridgeTests.test_prepared_launch_review_requires_distinct_exact_approval',
     'test_graph_ge_bridge.GraphEngineeringBridgeTests.test_prepare_binds_and_exposes_the_installed_worker_export_scope',
     'test_graph_ge_bridge.GraphEngineeringBridgeTests.test_launch_refuses_export_beyond_reviewed_paths_before_any_model_call',
     'test_graph_ge_bridge.WorkerExportAndProvenanceTests.test_policy_accepts_only_a_closed_egress_set_that_keeps_jev',
     'test_graph_ge_bridge.WorkerExportAndProvenanceTests.test_policy_exports_only_exact_repository_files',
     'test_graph_ge_bridge.WorkerExportAndProvenanceTests.test_launch_review_context_shows_exactly_what_may_leave_this_machine',
     'test_graph_ge_bridge.WorkerExportAndProvenanceTests.test_non_local_worker_export_stays_inside_the_reviewed_task_paths'],
    ['test_graph_ge_bridge.GraphEngineeringBridgeTests.test_reviewed_launcher_identity_is_required',
     'test_graph_ge_bridge.GraphEngineeringBridgeTests.test_plan_cannot_expand_worker_or_publication_scope',
     'test_graph_ge_bridge.GraphEngineeringBridgeTests.test_launch_sends_private_brief_to_worker_plan_only',
     'test_graph_ge_bridge.GraphEngineeringBridgeTests.test_launch_without_review_refuses_before_any_model_call',
     'test_graph_ge_bridge.GraphEngineeringBridgeTests.test_stage_keeps_process_evidence_and_does_not_relaunch_same_log',
     'test_graph_ge_bridge.GraphEngineeringBridgeTests.test_worker_availability_drift_after_planning_prevents_run',
     'test_graph_ge_bridge.GraphEngineeringBridgeTests.test_candidate_state_drift_with_same_worker_prevents_run',
     'test_graph_ge_bridge.WorkerSelectionTests.test_oversized_selection_packet_refuses_before_review_request',
     'test_graph_ge_bridge.WorkerSelectionTests.test_each_single_available_worker_is_selected_alone',
     'test_graph_ge_bridge.WorkerSelectionTests.test_owner_order_skips_unavailable_workers_and_stops_at_first_eligible',
     'test_graph_ge_bridge.WorkerSelectionTests.test_first_available_local_worker_spawns_no_client_probe',
     'test_graph_ge_bridge.WorkerSelectionTests.test_cost_cap_excludes_clients_without_a_hard_ceiling_before_probing',
     'test_graph_ge_bridge.WorkerSelectionTests.test_no_available_authorized_worker_refuses_with_every_state',
     'test_graph_ge_bridge.WorkerSelectionTests.test_configured_but_unauthorized_worker_is_never_selected',
     'test_graph_ge_bridge.WorkerSelectionTests.test_unknown_capabilities_and_unsupported_settings_are_refused',
     'test_graph_ge_bridge.WorkerSelectionTests.test_pinned_effort_and_worker_reach_export_plan_and_dual_packet',
     'test_graph_ge_bridge.WorkerSelectionTests.test_plan_must_name_the_selected_worker',
     'test_graph_ge_bridge.WorkerSelectionTests.test_review_is_stale_when_any_candidate_state_changes',
     'test_graph_ge_bridge.WorkerSelectionTests.test_local_probe_is_loopback_bounded_proxy_free_and_refuses_redirects',
     'test_graph_ge_bridge.WorkerSelectionTests.test_installed_probe_failures_are_unknown_not_available',
     'test_graph_ge_bridge.WorkerSelectionTests.test_private_profiles_refuse_symlinked_oversized_or_malformed_lists',
     'test_graph_ge_bridge.WorkerSelectionTests.test_installed_probe_revalidates_the_reviewed_runtime_before_spawning',
     'test_graph_ge_bridge.BridgeFenceRecoveryTests.test_post_planning_selection_replay_holds_its_own_operation_authority',
     'test_graph_ge_bridge.BridgeFenceRecoveryTests.test_foreign_stage_logs_refuse_without_fencing_a_stage_that_never_ran',
     'test_graph_ge_bridge.WorkerSelectionTests.test_policy_excluded_dirty_paths_refuse_before_review_or_spend',
     'test_graph_ge_bridge.GeWorkspaceCaptureTests.test_symlinks_are_refused_unless_excluded_and_head_identical',
     'test_graph_ge_bridge.GeWorkspaceCaptureTests.test_this_repository_needs_its_agent_symlinks_excluded',
     'test_graph_ge_bridge.GraphEngineeringBridgeTests.test_launch_refuses_a_run_that_escalated_to_an_unreviewed_worker',
     'test_graph_ge_bridge.WorkerExportAndProvenanceTests.test_only_the_reviewed_worker_may_produce_a_candidate'],
    ['test_graph_ge_bridge.GraphEngineeringBridgeTests.test_completion_proof_requires_store_and_recovery',
     'test_graph_ge_bridge.GraphEngineeringBridgeTests.test_terminal_failure_disposition_requires_no_publication',
     'test_graph_ge_bridge.GraphEngineeringBridgeTests.test_learning_requires_real_review_and_archive_preserves_history',
     'test_graph_ge_bridge.GraphEngineeringBridgeTests.test_interrupted_feedback_archive_replays_exact_manifest',
     'test_graph_ge_bridge.GraphEngineeringBridgeTests.test_launch_review_artifacts_survive_partial_archive',
     'test_graph_ge_bridge.GraphEngineeringBridgeTests.test_recorded_decisions_are_retained_before_explicit_fresh_retry',
     'test_graph_ge_bridge.GraphEngineeringBridgeTests.test_retry_retires_brief_only_and_stale_pending_request',
     'test_graph_ge_bridge.GraphEngineeringBridgeTests.test_retry_refuses_unrecorded_response',
     'test_graph_ge_bridge.GraphEngineeringBridgeTests.test_feedback_intent_without_pid_recovers_through_idempotent_event',
     'test_graph_ge_bridge.GraphEngineeringBridgeTests.test_feedback_intent_without_pid_and_with_logs_retains_fence',
     'test_graph_ge_bridge.GraphEngineeringBridgeTests.test_pidless_stage_logs_retain_uncertain_child_fence',
     'test_graph_ge_bridge.GraphEngineeringBridgeTests.test_pidless_stage_without_logs_can_abort_before_spawn',
     'test_graph_ge_bridge.BridgeFenceRecoveryTests.test_bridge_authority_admits_only_the_fenced_ledgers_own_controller',
     'test_graph_ge_bridge.BridgeFenceRecoveryTests.test_each_dispatch_archives_its_stage_logs_under_its_own_namespace',
     'test_graph_ge_bridge.GraphEngineeringBridgeTests.test_run_recovery_selection_replay_holds_recovery_authority',
     'test_graph_ge_bridge.GraphEngineeringBridgeTests.test_run_without_admissible_candidate_is_disposed_not_stranded',
     'test_graph_ge_bridge.GraphEngineeringBridgeTests.test_generic_capture_error_keeps_the_recovery_fence',
     'test_graph_ge_bridge.GraphEngineeringBridgeTests.test_failed_run_reconciliation_hands_the_dispatch_head_to_disposition',
     'test_graph_ge_bridge.GeWorkspaceCaptureTests.test_unreported_worktree_is_disposed_only_when_provably_untouched',
     'test_graph_ge_bridge.WorkerExportAndProvenanceTests.test_escalated_worker_run_is_disposed_without_capturing_bytes'],
]
PENDING_DECLARATION_ONLY_HANDLERS = frozenset()
if not PENDING_DECLARATION_ONLY_HANDLERS <= SETUP_TASKS or PENDING_DECLARATION_ONLY_HANDLERS & HANDLERS.keys():
    raise graph.GraphError('declaration-only completion registry is inconsistent')
# Removing any installed fixed target still revokes the dynamic lane.
REQUIRED_HANDLERS = ((SETUP_TASKS - PENDING_DECLARATION_ONLY_HANDLERS)
                     - {bootstrap.TASK}) | set(HARNESS_TASKS)

HANDLERS['GRAPH-COMPLETION'][3].extend('test_graph_authorities.CentralVerificationTests.' + name for name in (
    'test_preanchor_real_process_receipt_needs_no_anchor_or_coverage',
    'test_missing_reordered_failed_or_substituted_evidence_refuses',
    'test_changed_source_mode_or_canonical_state_revokes',
    'test_actual_failure_lock_and_stale_preparation_never_publish_success',
    'test_late_retained_artifact_change_cannot_survive_source_replay',
    'test_publication_and_input_races_refuse_and_primary_error_is_preserved',
))


def _lifecycle():
    from scripts.masterpiece import graph_lifecycle
    return graph_lifecycle


def _bridge():
    from scripts.masterpiece import graph_ge_bridge
    return graph_ge_bridge


def harness_request(request):
    return isinstance(request,dict) and request.get('kind') == HARNESS_KIND


def criteria(task):
    if task == CAPTURE_TASK:
        return list(_capture().CRITERIA)
    if task in HANDLERS:
        return [task.replace("GRAPH-", "GE-") + f"-{index:03d}" for index in range(1, 5)]
    if isinstance(task, str) and task.startswith("BP-RECON-"):
        product_tasks.task_cases(task, graph.GraphError)
        return [task.replace("BP-RECON-", "BR-") + f"-{index:03d}" for index in range(1, 5)]
    raise graph.GraphError("unregistered setup completion target")


def rows(db):
    if db.execute("SELECT name FROM sqlite_master WHERE name='graph_completion' AND type='table'").fetchone() is None:
        return []
    result = [dict(row) for row in db.execute("SELECT * FROM graph_completion ORDER BY rowid")]
    for row in result:
        request = graph.strict_json(row["request"])
        validate_request(request)
        if request["id"] != row["id"] or request["task"] != row["task"] or graph.digest(request) != row["request_sha"]:
            raise graph.GraphError("retained completion request changed")
        if (row["response"] is None) != (row["response_sha"] is None):
            raise graph.GraphError("partial completion response")
        if row["response"] is not None and hashlib.sha256(row["response"].encode()).hexdigest() != row["response_sha"]:
            raise graph.GraphError("retained completion response changed")
    return result


def ancestors(value, task):
    nodes, requires, _ = graph.validate(value)
    pending, seen = [task], set()
    while pending:
        key = pending.pop()
        if key not in nodes:
            raise graph.GraphError("completion target or prerequisite removed")
        if key not in seen:
            seen.add(key)
            pending.extend(requires[key])
    return seen


def target(value, task):
    node = graph.validate(value)[0].get(task, {})
    if product_tasks.is_development_task(node):
        from scripts.masterpiece import graph_product_execution as product
        product.recipe(node)
        return node['payload']
    criteria(task)
    setup_task = (node.get("authority") == "engineering" and node.get("kind") == "task"
                  and node.get("payload", {}).get("package") == "GRAPH-SETUP")
    if not setup_task and not product_tasks.is_reconciliation_task(node) and not is_capture_task(node) and not is_harness_task(node):
        raise graph.GraphError("completion cannot admit product or owner work")
    return node["payload"]


def implementation_scopes(retained):
    """Derived eligible evidence, never a reviewer-supplied completion flag."""
    if (not isinstance(retained, list) or any(not isinstance(item, dict)
            or item.get("purpose") not in {"IMPLEMENTATION", "RESTORE_TO_REVIEW", "ATTESTED_INSTALLATION"}
            or not isinstance(item.get("reconciliations"), list) for item in retained)):
        return []
    return [item["id"] for item in retained
            if ((item.get("purpose") == "IMPLEMENTATION" and item.get("application") == "MATCHES_PROPOSAL")
                or (item.get("purpose") == "ATTESTED_INSTALLATION" and item.get("application") == "ATTESTED_HISTORY"))
            and item.get("reconciliations") == []]


def history(db, value, task, *, installation=None):
    return _history_from_inputs(value, task, _history_inputs(db), installation=installation)


def _history_inputs(db):
    # All setup tasks share the same control/source closure. No submitter may
    # relabel a successor's contrary finding as unrelated to its predecessors.
    findings = bootstrap.finding_inventory(db)
    links = repairs.recovery_links(db)
    reconciled = {}
    for identifier, link in links.items():
        descriptor = {"restoration_scope": identifier, **link}
        for scope in [link["root"], *(entry["scope"] for entry in link["chain"])]:
            reconciled.setdefault(scope, []).append(descriptor)
    by_task = {}
    for row in scopes.rows(db):
        request = graph.strict_json(row['request'])
        proposal = request.get('proposal') if isinstance(request, dict) else None
        task = proposal.get('task') if isinstance(proposal, dict) else None
        if not isinstance(task, str) or not task:
            raise graph.GraphError('scope inventory contains invalid task routing')
        by_task.setdefault(task, []).append(row)
    return findings, reconciled, by_task


def _history_from_inputs(value, task, inputs, *, installation=None):
    findings, reconciled, scope_rows = inputs
    retained = []
    for row in scope_rows.get(task, []):
        request = graph.strict_json(row["request"])
        if request['proposal']['task'] != task:
            raise graph.GraphError('scope routing changed inside captured history')
        if row["closure"] is None:
            raise graph.GraphError("completion target scope remains open")
        if row["response"] is not None and scope_policy.review(graph.strict_json(row["response"]), request, row["request_sha"]):
            closure = graph.strict_json(row["closure"])
            applied = closure.get("application", closure.get("observed", {}).get("conformance", {})).get("state")
            reconciliation = reconciled.get(row["id"], [])
            inverse = "recovery" in request
            if (applied not in {"MATCHES_PROPOSAL", "NOT_APPLIED"}
                    and not (applied in {"PARTIALLY_APPLIED", "DIVERGED"} and reconciliation)):
                raise graph.GraphError("completion requires reconciled application history")
            if inverse and applied == "MATCHES_PROPOSAL" and not reconciliation:
                raise graph.GraphError("completion requires validated restoration evidence")
            retained.append({"id": row["id"], "request_sha256": row["request_sha"],
                             "review_sha256": row["response_sha"], "closure_sha256": row["closure_sha"],
                             "handoff": request["proposal"]["handoff"], "application": applied,
                             "purpose": "RESTORE_TO_REVIEW" if inverse else "IMPLEMENTATION",
                             "reconciliations": reconciliation})
    if (installation is not None and installation.get('state') == 'ACCEPTED_INSTALLATION_HISTORY'
            and task in installation['members']):
        retained.append({'id': installation['request_id'] + ':' + task,
                         'request_sha256': installation['request_sha256'],
                         'review_sha256': installation['review_sha256'], 'closure_sha256': None,
                         'handoff': None, 'application': 'ATTESTED_HISTORY',
                         'purpose': 'ATTESTED_INSTALLATION', 'reconciliations': []})
    if not implementation_scopes(retained):
        node = graph.validate(value)[0].get(task, {})
        untouched_chapter = (product_tasks.is_reconciliation_task(node)
                             and not scope_rows.get(task))
        evidence_only_harness = is_harness_task(node) and not scope_rows.get(task)
        if not untouched_chapter and not evidence_only_harness:
            raise graph.GraphError("completion requires retained applied implementation evidence")
    # Independent task observations must not expose aliases into the private
    # shared inventory (or into another task's returned history).
    return copy.deepcopy((retained, findings))


def validate_request(request):
    if isinstance(request, dict) and request.get('kind') in {'PRODUCT_COMPLETION_V1', 'SPECIFICATION_COMPLETION_V1'}:
        from scripts.masterpiece import graph_product_execution as product
        if (set(request) != REQUEST_FIELDS | {'kind', 'product_evidence'}
                or request['exclusions'] != (product.SPECIFICATION_EXCLUSIONS if request['kind'] == 'SPECIFICATION_COMPLETION_V1' else product.EXCLUSIONS)
                or request['criteria'] != list(request['product_evidence']['check']['criteria'])
                or not request['criteria'] or request['tests'] != request['product_evidence']['check']['criteria']
                or str(uuid.UUID(request['id'])) != request['id']):
            raise graph.GraphError('invalid closed product completion request')
        specification = request['kind'] == 'SPECIFICATION_COMPLETION_V1'
        check = request['product_evidence']['check']
        if specification != (check.get('recipe') == product.SPECIFICATION):
            raise graph.GraphError('specification document completion cannot claim product behaviour')
        handoffs.owner_name(request['owner'])
        handoffs.owner_name(request['reviewer'])
        if request['owner'] == request['reviewer'] or type(request['seq']) is not int or request['seq'] < 0:
            raise graph.GraphError('product completion requires independent reviewer/exact sequence')
        return
    readonly = chapter_review.typed(request)
    harness = harness_request(request)
    detector = isinstance(request, dict) and request.get('task') == DETECTOR_TASK
    agent = isinstance(request, dict) and request.get('kind') == AGENT_KIND
    extra = ({'kind', 'detector_evidence'} if detector else
             {'kind', 'chapter_subject'} if readonly else
             {'kind', 'harness_evidence'} if harness else
             {'kind', 'agent_evidence'} if agent else set())
    if not isinstance(request, dict) or set(request) != REQUEST_FIELDS | extra:
        raise graph.GraphError("invalid completion request fields")
    if detector:
        evidence = request['detector_evidence']
        if (request['kind'] != DETECTOR_KIND or not isinstance(evidence, dict)
                or set(evidence) != {'kind', 'profile', 'contract', 'calibration', 'profile_id',
                                      'event_protocol', 'contract_id', 'calibration_id', 'source'}
                or evidence.get('kind') != DETECTOR_KIND
                or not all(isinstance(evidence.get(key), str) and evidence[key]
                           for key in ('profile_id', 'event_protocol', 'contract_id', 'calibration_id'))):
            raise graph.GraphError('detector completion request lacks canonical evidence identity')
    if readonly:
        chapter_review.validate(request)
    if harness:
        evidence=request['harness_evidence']
        if (request['task'] not in {'H1-HARNESS','H2-LAUNCHER-RECOVERY'}
                or not isinstance(evidence,dict) or evidence.get('kind')!='CANONICAL_HARNESS_COMPLETION_EVIDENCE_V1'
                or evidence.get('task')!=request['task'] or evidence.get('source_binding')!=request['binding']):
            raise graph.GraphError('typed harness completion requires exact canonical producer evidence')
    if agent:
        evidence = request['agent_evidence']
        if (request['task'] != 'GRAPH-AGENT-LAUNCH' or not isinstance(evidence, dict)
                or evidence.get('kind') != 'GRAPH_GE_MANAGED_CANDIDATE_V1'
                or evidence.get('task') != request['task']
                or evidence.get('completion_authority') is not False):
            raise graph.GraphError('agent completion requires real bound managed candidate evidence')
    if str(uuid.UUID(request["id"])) != request["id"]:
        raise graph.GraphError("invalid completion nonce")
    if request["criteria"] != criteria(request["task"]) or request["exclusions"] != EXCLUSIONS:
        raise graph.GraphError("completion criterion or authority contract changed")
    handoffs.owner_name(request["owner"])
    handoffs.owner_name(request["reviewer"])
    if request["owner"] == request["reviewer"] or type(request["seq"]) is not int or request["seq"] < 0:
        raise graph.GraphError("independent reviewer and exact completion sequence required")


def validate_response(response, request, sha, *, current=False):
    """Validate historical format by default; admission explicitly requires current.

    Legacy review bytes remain intelligible, not current implementation evidence.
    Only the exact old six-field scope projection receives legacy validation.
    """
    product = request.get('kind') in {'PRODUCT_COMPLETION_V1', 'SPECIFICATION_COMPLETION_V1'}
    surface = product and 'ac_evidence' in request['product_evidence']['check']
    readonly = chapter_review.typed(request)
    harness = harness_request(request)
    detector = request.get('task') == DETECTOR_TASK
    agent = request.get('kind') == AGENT_KIND
    extra = ({'harness_evidence_sha256','harness_disposition'} if harness else set()) | ({'agent_evidence_sha256'} if agent else set()) | ({'product_evidence_sha256'} if product else set()) | ({'external_captures'} if surface else set()) | ({'detector_evidence_sha256'} if detector else set())
    if readonly:
        chapter_review.validate(request)
        extra.add('chapter_subject_sha256')
    if not isinstance(response, dict) or set(response) != RESPONSE_FIELDS | extra:
        raise graph.GraphError("invalid completion review fields")
    if harness:
        _lifecycle().validate_harness_review(response,request)
    if agent and response['agent_evidence_sha256'] != graph.digest(request['agent_evidence']):
        raise graph.GraphError('independent agent review did not bind the managed candidate proof')
    if detector and response['detector_evidence_sha256'] != graph.digest(request['detector_evidence']):
        raise graph.GraphError('independent detector review lacks exact canonical evidence binding')
    if readonly and response['chapter_subject_sha256'] != request['chapter_subject']['sha256']:
        raise graph.GraphError('independent chapter review subject mismatch')
    if product and response['product_evidence_sha256'] != graph.digest(request['product_evidence']):
        raise graph.GraphError('product completion requires exact execution/artifact/environment assessment')
    if surface:
        from scripts.masterpiece import graph_product_execution as execution_adapter
        captured = execution_adapter.capture_external(request['product_evidence']['check'], response['external_captures'])
        if any(item['operator'] == request['owner'] for item in captured.values()):
            raise graph.GraphError('external product observations require an independent operator')
    for response_key, expected in (("request_id", request["id"]), ("request_sha256", sha),
                                   ("reviewer", request["reviewer"]), ("binding", request["binding"]),
                                   ("exclusions", request['exclusions'])):
        if response[response_key] != expected:
            raise graph.GraphError("completion review identity/source/exclusions mismatch")
    if not isinstance(response["criteria"], list) or len(response["criteria"]) != len(request["criteria"]):
        raise graph.GraphError("complete ordered completion assessments required")
    legacy_fields = {"id", "request_sha256", "review_sha256", "closure_sha256", "handoff", "application"}
    legacy = (not current and isinstance(request["scopes"], list) and bool(request["scopes"])
              and all(isinstance(item, dict) and set(item) == legacy_fields for item in request["scopes"]))
    allowed_scopes = ([item["id"] for item in request["scopes"] if item["application"] == "MATCHES_PROPOSAL"]
                      if legacy else implementation_scopes(request["scopes"]))
    for key, item in zip(request["criteria"], response["criteria"]):
        if not isinstance(item, dict) or set(item) != {"id", "boundary", "evidence", "falsifier", "tests", "scopes"} | ({'adequacy'} if surface else set()) or item["id"] != key:
            raise graph.GraphError("completion assessment fields or criterion changed")
        if surface:
            adequate = item['adequacy']
            if (not isinstance(adequate, dict) or set(adequate) != {'adequate', 'reason', 'evidence_sha256', 'external_sha256'}
                    or adequate['adequate'] is not True
                    or adequate['evidence_sha256'] != graph.digest(request['product_evidence']['check']['ac_evidence'][key])
                    or adequate['external_sha256'] != graph.digest(captured)):
                raise graph.GraphError('each AC requires independent adequate exact local/external evidence')
            handoffs.text(adequate['reason'], 'per-AC evidence adequacy rationale')
        for field in ("boundary", "evidence", "falsifier"):
            handoffs.text(item[field], "independent completion " + field)
        if item["tests"] != request["tests"][key]:
            raise graph.GraphError("completion assessment lacks exact executed test/scope evidence")
        for field, allowed in (("tests", request["tests"][key]), ("scopes", allowed_scopes)):
            values = item[field]
            if (readonly or (harness and not allowed_scopes)) and field == 'scopes':
                if values != []:
                    raise graph.GraphError('read-only chapter review cannot claim implementation scopes')
                continue
            if not isinstance(values, list) or not values or any(not isinstance(v, str) for v in values) or len(values) != len(set(values)) or not set(values) <= set(allowed):
                raise graph.GraphError("completion assessment lacks exact executed test/scope evidence")
    for field in ("findings", "in_scope_limitations"):
        if not isinstance(response[field], list):
            raise graph.GraphError("explicit completion findings/limitations required")
        for item in response[field]:
            handoffs.text(item, "completion " + field)


def context(directory, value):
    binding, attempts = bootstrap.checks(directory, value)
    successful = []
    retained = {row["id"]: row for row in runtime.rows(directory)}
    for identifier in attempts.values():
        successful.extend(graph.strict_json(runtime.artifact(directory, retained[identifier], "result.json").read_bytes())["successes"])
    return binding, attempts, sorted(successful)


def task_tests(task, successful):
    cases = (_capture().CASE_GROUPS if task == CAPTURE_TASK else
             HANDLERS[task] if task in HANDLERS else product_tasks.task_cases(task, graph.GraphError))
    selected = {key: ["scripts.masterpiece." + case for case in group] for key, group in zip(criteria(task), cases)}
    if any(not set(cases) <= set(successful) for cases in selected.values()):
        raise graph.GraphError("completion evidence handler has no current executed tests")
    return selected


def base_available(value, current, bootstrap_state):
    nodes = graph.validate(value)[0]
    available = {key: graph.digest(node) for key, node in nodes.items() if node["kind"] == "artifact"}
    available.update(current[1])
    if bootstrap_state["state"] == "CURRENT_ENGINEERING_EVIDENCE":
        available[bootstrap.TASK] = graph.digest(bootstrap_state)
    return available


def _add_completed_packages(value, available):
    nodes = graph.validate(value)[0]
    for key in graph.completed_packages(value, available.keys()) - available.keys():
        available[key] = graph.digest(nodes[key])
    return available


def completion_targets(value, *, include_reconciliation=False):
    """Fixed setup handlers first; dynamic work only after setup has completed.

    Keeping the dynamic lane out of incomplete setup snapshots preserves the
    fixed construction protocol and prevents a partial handler registry from
    silently broadening completion targets.
    """
    targets = list(HANDLERS)
    if not include_reconciliation or not REQUIRED_HANDLERS <= set(HANDLERS):
        return targets
    nodes = graph.validate(value)[0]
    # Harness children are fixed registry entries above; the dynamic lane adds
    # only work the fixed registry does not already carry.
    return targets + [key for key in sorted(nodes) if key not in HANDLERS
                      and (product_tasks.is_reconciliation_task(nodes[key]) or is_capture_task(nodes[key]))]


def project(directory, value, current, retained, histories, bootstrap_state, *, include_reconciliation=False):
    binding, attempts, successful = current
    nodes, requires, order = graph.validate(value)
    available = base_available(value, current, bootstrap_state)
    latest = {row["task"]: row for row in retained}
    results = []
    targets = set(completion_targets(value, include_reconciliation=include_reconciliation))
    for task in order:
        if task not in targets:
            continue
        row = latest.get(task)
        result = {"id": task, "state": "NOT_ADMITTED"}
        try:
            payload = target(value, task)
            if task == CAPTURE_TASK:
                _capture().completion_ready(graph.ROOT, directory)
            if product_tasks.is_reconciliation_task(nodes[task]):
                product_tasks.completion_ready(nodes, task, graph.GraphError)
            if row is None:
                raise graph.GraphError("no independent task-completion review")
            request = graph.strict_json(row["request"])
            missing = requires[task] - available.keys()
            if missing:
                raise graph.GraphError("completion prerequisites unavailable: " + ", ".join(sorted(missing)))
            expected = {key: available[key] for key in sorted(requires[task])}
            with runtime.connect(directory) as db:
                record = handoffs.read_record(db, request["handoff"])
                transitions = list(db.execute("SELECT * FROM graph_handoff_events WHERE handoff=? AND seq>? ORDER BY seq", (request["handoff"], request["seq"])))
            bootstrap.unchanged_handoff(record, request, transitions=transitions)
            if histories[task] is None:
                raise graph.GraphError('completion history validation failed')
            actual_scopes, actual_findings = histories[task]
            if task == 'GRAPH-AGENT-LAUNCH' and request.get('agent_evidence') != _bridge().completion_proof(directory, task, actual_scopes):
                raise graph.GraphError('managed GE candidate evidence changed after completion preparation')
            if chapter_review.typed(request):
                chapter_review.replay(value, request)
            if harness_request(request) and request['harness_evidence'] != _lifecycle().harness_subject(directory,task):
                raise graph.GraphError('actual harness producer/native evidence changed')
            if (request["binding"] != binding or request["graph_sha256"] != graph.digest(value)
                    or request["attempts"] != attempts or request["prerequisites"] != expected
                    or request["trace"] != payload["trace"]
                    or request["tests"] != task_tests(task, successful)
                    or request["scopes"] != actual_scopes or request["findings"] != actual_findings):
                raise graph.GraphError("completion source/evidence/history is stale")
            if task == DETECTOR_TASK:
                validate_request(request)
                evidence = request['detector_evidence']
                pins = {key: evidence[key] for key in ('kind', 'profile', 'contract', 'calibration')}
                if detector_evidence(directory, pins) != evidence:
                    raise graph.GraphError('canonical detector evidence changed after review')
            result.update(request_id=row["id"], request_sha256=row["request_sha"])
            if row["response"] is None:
                result["state"] = "REVIEW_PENDING"
            else:
                response = graph.strict_json(row["response"])
                validate_response(response, request, row["request_sha"], current=True)
                result["state"] = "REVIEW_REJECTED" if response["findings"] or response["in_scope_limitations"] else "CURRENT_ENGINEERING_COMPLETION"
                result["review_sha256"] = row["response_sha"]
                if result["state"] == "CURRENT_ENGINEERING_COMPLETION":
                    available[task] = graph.digest(result)
                    _add_completed_packages(value, available)
        except (graph.GraphError, KeyError, TypeError) as error:
            result["reason"] = str(error)
        results.append(result)
    return {"tasks": results, "available": available, "binding": binding, "exclusions": EXCLUSIONS,
            "implementation_authority": False, "product_complete": False}


def snapshot(directory, value, *, include_reconciliation=False, installation=None):
    with runtime.connect(directory) as db:
        retained = rows(db)
        histories = {}
        inputs = None
        for task in completion_targets(value, include_reconciliation=include_reconciliation):
            try:
                # Publish the local bundle only after complete validation. A
                # shared failure retries on the next task, as before; a task's
                # own failure does not discard successfully captured inputs.
                if inputs is None:
                    inputs = _history_inputs(db)
                histories[task] = _history_from_inputs(value, task, inputs, installation=installation)
            except graph.GraphError:
                histories[task] = None
        heads = {row["id"]: handoffs.read_record(db, row["id"])["head_sha"] for row in db.execute("SELECT id FROM graph_handoffs ORDER BY rowid")}
    return retained, histories, heads


def _observe_local(directory, value=None, *, include_product=False):
    directory = runtime.safe_directory(directory)
    with runtime.connect(directory) as db:
        if not rows(db):
            return {"tasks": [], "available": {}, "exclusions": EXCLUSIONS,
                    "implementation_authority": False, "product_complete": False}
    value = value or graph.build()
    from scripts.masterpiece import graph_execution as execution
    installation = execution.installation_history(directory)
    before = snapshot(directory, value, installation=installation)
    try:
        current = context(directory, value)
        fixed = bootstrap.observe(directory, value)
        result = project(directory, value, current, before[0], before[1], fixed)
        include_reconciliation = "GRAPH-SETUP" in result["available"]
        if include_reconciliation:
            before = snapshot(directory, value, include_reconciliation=True, installation=installation)
            result = project(directory, value, current, before[0], before[1], fixed,
                             include_reconciliation=True)
        # Replay potentially lengthy evidence first. A checkpoint during those
        # reads must be caught by the terminal history/head snapshot.
        if (fixed != bootstrap.observe(directory, value) or current != context(directory, value)
                or installation != execution.installation_history(directory)
                or current[0] != runtime.binding(graph.build())
                or before != snapshot(directory, value, include_reconciliation=include_reconciliation,
                                      installation=installation)):
            raise graph.GraphError("completion evidence changed during observation")
        if include_product:
            result = project_products(directory, value, result)
        return result
    except (graph.GraphError, OSError, KeyError, TypeError) as error:
        return {"tasks": [{"id": task, "state": "NOT_ADMITTED", "reason": str(error)}
                          for task in completion_targets(value, include_reconciliation=False)],
                "available": {}, "exclusions": EXCLUSIONS, "implementation_authority": False, "product_complete": False}


def observe(directory, value=None, *, include_product=True):
    directory = runtime.safe_directory(directory)
    with runtime.connect(directory) as db:
        has_product = any(graph.strict_json(row['request']).get('kind') in {'PRODUCT_COMPLETION_V1', 'SPECIFICATION_COMPLETION_V1'} for row in rows(db))
    if not include_product or not has_product:
        return _observe_local(directory, value)
    value = value or graph.build()
    local = _observe_local(directory, value)
    return project_products(directory, value, local)


def prepare(directory, owner, reviewer, identifier, seq, task, *, retry=False, detector_input=None):
    directory = runtime.safe_directory(directory)
    with runtime.lease(directory):
        value = graph.build()
        payload = target(value, task)
        if task == DETECTOR_TASK:
            if detector_input is None:
                raise graph.GraphError('detector completion requires retained canonical contract and calibration pins')
        elif detector_input is not None:
            raise graph.GraphError('detector evidence applies only to detector compatibility completion')
        nodes = graph.validate(value)[0]
        if product_tasks.is_development_task(nodes[task]):
            return prepare_product(directory, value, owner, reviewer, identifier, seq, task, retry=retry)
        if product_tasks.is_reconciliation_task(nodes[task]):
            product_tasks.completion_ready(nodes, task, graph.GraphError)
        current = context(directory, value)
        from scripts.masterpiece import graph_execution as execution
        installation = execution.installation_history(directory)
        view = observe(directory, value)
        fixed = bootstrap.observe(directory, value)
        available = {**base_available(value, current, fixed), **view["available"]}
        _, requires, _ = graph.validate(value)
        if requires[task] - available.keys():
            raise graph.GraphError("completion target prerequisites are not current")
        if task == DETECTOR_TASK:
            detector_subject = detector_evidence(directory, detector_input)
        with runtime.connect(directory, writable=True) as db:
            db.execute("BEGIN IMMEDIATE")
            scopes.assert_closed(db)
            record = handoffs.current_record(db)
            scopes.ownership(record, owner, identifier, seq)
            active = graph.validate(value)[0].get(record['node'], {})
            if not (product_tasks.is_setup_task(active) or product_tasks.is_reconciliation_task(active)
                    or product_tasks.is_development_task(active) or is_capture_task(active) or is_harness_task(active)):
                raise graph.GraphError('completion renewal requires closed task type')
            if not product_tasks.is_development_task(active):
                target(value, record['node'])
            if task not in ancestors(value, record["node"]):
                raise graph.GraphError("completion renewal requires target or actual descendant ownership")
            scope_history, findings = history(db, value, task, installation=installation)
            request = {"id": str(uuid.uuid4()), "task": task, "owner": owner, "reviewer": reviewer,
                       "handoff": identifier, "seq": seq, "head_sha": record["head_sha"],
                       "graph_sha256": graph.digest(value), "binding": current[0], "attempts": current[1],
                       "criteria": criteria(task), "tests": task_tests(task, current[2]), "trace": payload["trace"],
                       "prerequisites": {key: available[key] for key in sorted(requires[task])},
                       "scopes": scope_history, "findings": findings, "exclusions": EXCLUSIONS}
            if task == DETECTOR_TASK:
                request.update(kind=DETECTOR_KIND, detector_evidence=detector_subject)
            if is_harness_task(nodes[task]):
                request.update(kind=HARNESS_KIND,harness_evidence=_lifecycle().harness_subject(directory,task))
            if task == 'GRAPH-AGENT-LAUNCH':
                request.update(kind=AGENT_KIND,
                               agent_evidence=_bridge().completion_proof(directory, task, scope_history))
            if product_tasks.is_reconciliation_task(nodes[task]) and not scope_history:
                request.update(kind=chapter_review.KIND,
                               chapter_subject=chapter_review.subject(value, task))
            validate_request(request)
            previous = next((row for row in reversed(rows(db)) if row["task"] == task), None)
            if previous and not retry:
                old = graph.strict_json(previous["request"])
                if previous["response"] is None and old == {**request, "id": old["id"]}:
                    return {"request": old, "request_sha256": previous["request_sha"], "reused": True}
                raise graph.GraphError("prior completion review retained; explicit retry required")
            if ((task == DETECTOR_TASK and detector_evidence(directory, detector_input) != detector_subject)
                    or current != context(directory, value) or view != observe(directory, value)
                    or fixed != bootstrap.observe(directory, value) or current[0] != runtime.binding(graph.build())):
                raise graph.GraphError("completion inputs changed during preparation")
            db.execute("CREATE TABLE IF NOT EXISTS graph_completion (id TEXT PRIMARY KEY, task TEXT NOT NULL, request TEXT NOT NULL, request_sha TEXT NOT NULL, response TEXT, response_sha TEXT)")
            sha = graph.digest(request)
            db.execute("INSERT INTO graph_completion VALUES (?,?,?,?,NULL,NULL)", (request["id"], task, json.dumps(request), sha))
        return {"request": request, "request_sha256": sha, "reused": False}


def record_review(directory, identifier, request_sha, review_sha, path):
    directory = runtime.safe_directory(directory)
    if path.parent != directory or runtime.checked_file(directory, path.name) != path:
        raise graph.GraphError("completion review must be directly in retained private evidence")
    raw = path.read_bytes()
    if len(raw) > 256 * 1024 or hashlib.sha256(raw).hexdigest() != review_sha:
        raise graph.GraphError("completion review artifact size/hash mismatch")
    response = graph.strict_json(raw)
    with runtime.lease(directory), runtime.connect(directory, writable=True) as db:
        db.execute("BEGIN IMMEDIATE")
        scopes.assert_closed(db)
        retained = rows(db)
        row = next((row for row in retained if row["id"] == identifier), None)
        if row is None or row["request_sha"] != request_sha or row["response"] is not None or row != next(item for item in reversed(retained) if item["task"] == row["task"]):
            raise graph.GraphError("completion request replaced or already answered")
        request = graph.strict_json(row["request"])
        if chapter_review.typed(request):
            chapter_review.replay(graph.build(), request)
        validate_response(response, request, request_sha, current=True)
        record = handoffs.current_record(db)
        scopes.ownership(record, request["owner"], request["handoff"], request["seq"])
        state = observe(directory)
        selected = next(item for item in state["tasks"] if item["id"] == request["task"])
        if selected["state"] != "REVIEW_PENDING" or selected["request_id"] != identifier:
            raise graph.GraphError("completion review no longer matches current prerequisites/evidence")
        if request["binding"] != runtime.binding(graph.build()):
            raise graph.GraphError("source changed before retaining completion review")
        db.execute("UPDATE graph_completion SET response=?,response_sha=? WHERE id=? AND response IS NULL", (raw.decode(), review_sha, identifier))
    result = observe(directory)
    selected = next(item for item in result["tasks"] if item["id"] == request["task"])
    return {**result, "id": request["task"], "state": selected["state"]}


def product_context(directory, value, task, available):
    """S1 evidence for one joined effect; semantic S0 is never added to available."""
    from scripts.masterpiece import graph_execution as execution
    from scripts.masterpiece import graph_product_execution as product
    from scripts.masterpiece import graph_admission as admission
    nodes, requires, _ = graph.validate(value)
    payload = target(value, task)
    with runtime.connect(directory) as db:
        record = handoffs.current_record(db)
        candidates = [item for item in execution.records(db) if item['base']['task'] == task
                      and item['base']['purpose'] == 'IMPLEMENTATION']
        if not candidates:
            raise graph.GraphError('no actual joined product execution')
        item = candidates[-1]
        row, original = execution.scope_record(db, item['base'])
        if not scope_policy.product_request(original):
            raise graph.GraphError('product completion cannot borrow setup execution')
        scope_history, findings = history(db, value, task)
    # The exact effect's owner/head remains mandatory through its S1 checks.
    base = item['base']
    current, plan = execution.check_context(directory, base['id'], base['owner'], base['handoff'], base['seq'], allow_released=True)
    original_payload = original['product_authority']['declaration']['payload']
    if ({k: v for k, v in original_payload.items() if k != 'declaration_binding'} !=
            {k: v for k, v in payload.items() if k != 'declaration_binding'}):
        raise graph.GraphError('product declaration/AC boundary changed after admission')
    missing = requires[task] - available.keys() - {'BLUEPRINT-SEMANTICS'}
    if missing:
        raise graph.GraphError('current product completion prerequisites missing: ' + ', '.join(sorted(missing)))
    admission.replay_product(directory, original, current=False)
    retained = {r['id']: r for r in runtime.rows(directory)}
    latest = {link['task']: retained[link['attempt']] for link in current['checks']}
    if set(latest) != set(current['base']['checks']):
        raise graph.GraphError('product completion lacks full joined check plan')
    for key in execution.PLAN:
        if not runtime.admitted(directory, latest[key], plan['source']):
            raise graph.GraphError('product graph prerequisites are not current executed evidence')
    evidence = product.admitted(directory, latest[product.CHECK], plan['source'])
    if evidence is None or row['id'] not in implementation_scopes(scope_history):
        raise graph.GraphError('product completion lacks eligible applied implementation/case evidence')
    prerequisites = {key: available[key] for key in sorted(requires[task] - {'BLUEPRINT-SEMANTICS'})}
    if original['kind'] != 'SPECIFICATION_SCOPE_V1':
        prerequisites['BLUEPRINT-SEMANTICS'] = {'kind': 'HISTORICAL_EXACT_EFFECT_ONLY',
            'scope': row['id'], 'authority_sha256': graph.digest(original['product_authority'])}
    result = {'execution': item['base']['id'], 'execution_head': current['head'], 'plan': plan,
              'scope': row['id'], 'request_sha256': row['request_sha'], 'review_sha256': row['response_sha'],
              'closure_sha256': row['closure_sha'], 'check': evidence}
    if execution.check_context(directory, base['id'], base['owner'], base['handoff'], base['seq'], allow_released=True) != (current, plan):
        raise graph.GraphError('product completion execution changed at terminal boundary')
    return result, prerequisites, scope_history, findings


def project_products(directory, value, local):
    """Extend C's local projection; no semantic gate or owner availability forged."""
    from scripts.masterpiece import graph_controller as controller
    before = controller.control_snapshot(directory)
    source = runtime.binding(value)
    if local.get('binding', source) != source:
        raise graph.GraphError('product completion local prerequisite source changed')
    with runtime.connect(directory) as db:
        latest = {row['task']: row for row in rows(db) if graph.strict_json(row['request']).get('kind') in {'PRODUCT_COMPLETION_V1', 'SPECIFICATION_COMPLETION_V1'}}
    result = copy.deepcopy(local)
    for key in graph.validate(value)[2]:
        row = latest.get(key)
        if row is None:
            continue
        state = {'id': key, 'state': 'NOT_ADMITTED'}
        try:
            request = graph.strict_json(row['request'])
            evidence, prerequisites, scope_history, findings = product_context(directory, value, key, result['available'])
            with runtime.connect(directory) as db:
                record = handoffs.read_record(db, request['handoff'])
                transitions = list(db.execute('SELECT * FROM graph_handoff_events WHERE handoff=? AND seq>? ORDER BY seq',
                                               (request['handoff'], request['seq'])))
            bootstrap.unchanged_handoff(record, request, transitions=transitions)
            if (request['binding'] != source or request['graph_sha256'] != graph.digest(value)
                    or request['product_evidence'] != evidence or request['prerequisites'] != prerequisites
                    or request['scopes'] != scope_history or request['findings'] != findings
                    or request['trace'] != target(value, key)['trace']):
                raise graph.GraphError('product completion source/history/prerequisites/evidence is stale')
            state.update(request_id=row['id'], request_sha256=row['request_sha'])
            if row['response'] is None:
                state['state'] = 'REVIEW_PENDING'
            else:
                response = graph.strict_json(row['response'])
                validate_response(response, request, row['request_sha'], current=True)
                state.update(state='REVIEW_REJECTED' if response['findings'] or response['in_scope_limitations']
                             else 'CURRENT_ENGINEERING_COMPLETION', review_sha256=row['response_sha'],
                             completion_kind=('SPECIFICATION_LOCAL_DOCUMENT_REVIEW'
                                 if request['kind'] == 'SPECIFICATION_COMPLETION_V1' else 'PRODUCT_LOCAL_ACCEPTANCE'))
                if state['state'] == 'CURRENT_ENGINEERING_COMPLETION':
                    result['available'][key] = graph.digest(state)
        except (ValueError, OSError, KeyError, TypeError) as error:
            state['reason'] = str(error)
        result['tasks'].append(state)
    if source != runtime.binding(graph.build()) or before != controller.control_snapshot(directory):
        raise graph.GraphError('product completion changed at terminal source/control fence')
    return result


def prepare_product(directory, value, owner, reviewer, identifier, seq, task, *, retry):
    from scripts.masterpiece import graph_product_execution as product
    from scripts.masterpiece import graph_controller as controller
    handoffs.assert_no_processes(directory)
    before = controller.control_snapshot(directory)
    available = observe(directory, value, include_product=False)['available']
    evidence, prerequisites, scope_history, findings = product_context(directory, value, task, available)
    with runtime.connect(directory, writable=True) as db:
        db.execute('BEGIN IMMEDIATE')
        scopes.assert_closed(db)
        record = handoffs.current_record(db)
        scopes.ownership(record, owner, identifier, seq)
        active = graph.validate(value)[0].get(record['node'], {})
        if not product_tasks.is_development_task(active) or task not in ancestors(value, record['node']):
            raise graph.GraphError('product renewal requires actual typed descendant, never owner/sibling borrowing')
        specification = product_tasks.declarations.specification_task(target(value, task))
        request = {'kind': 'SPECIFICATION_COMPLETION_V1' if specification else 'PRODUCT_COMPLETION_V1', 'id': str(uuid.uuid4()), 'task': task,
            'owner': owner, 'reviewer': reviewer, 'handoff': identifier, 'seq': seq, 'head_sha': record['head_sha'],
            'graph_sha256': graph.digest(value), 'binding': runtime.binding(value),
            'attempts': {product.CHECK: evidence['check']['attempt']}, 'criteria': list(evidence['check']['criteria']),
            'tests': evidence['check']['criteria'], 'trace': target(value, task)['trace'],
            'prerequisites': prerequisites, 'scopes': scope_history, 'findings': findings,
            'exclusions': product.SPECIFICATION_EXCLUSIONS if specification else product.EXCLUSIONS, 'product_evidence': evidence}
        validate_request(request)
        previous = next((row for row in reversed(rows(db)) if row['task'] == task), None)
        if previous and not retry:
            raise graph.GraphError('prior product completion retained; explicit retry required')
        if (before != controller.control_snapshot(directory) or request['binding'] != runtime.binding(graph.build())
                or product_context(directory, value, task, available) != (evidence, prerequisites, scope_history, findings)):
            raise graph.GraphError('product completion changed before publication')
        db.execute('CREATE TABLE IF NOT EXISTS graph_completion (id TEXT PRIMARY KEY, task TEXT NOT NULL, request TEXT NOT NULL, request_sha TEXT NOT NULL, response TEXT, response_sha TEXT)')
        sha = graph.digest(request)
        db.execute('INSERT INTO graph_completion VALUES (?,?,?,?,NULL,NULL)', (request['id'], task, json.dumps(request), sha))
    return {'request': request, 'request_sha256': sha, 'reused': False}


HANDLERS['GRAPH-EXECUTION'][3].extend([
    'test_graph_execution.LifecycleProcessTests.test_owned_child_waits_for_actual_parent_acknowledgement',
    'test_graph_execution.LifecycleRecoveryTests.test_g12_afterimage_recovery_derives_exact_bytes_without_rewriting',
    'test_graph_execution.LifecycleRecoveryTests.test_legacy_control_writers_recover_exact_owned_publication_after_crash',
    'test_graph_controller.LifecycleBoundaryTests.test_preparation_prefix_holds_writer_and_unknown_event_never_closes',
    'test_graph_controller.LifecycleBoundaryTests.test_lifecycle_prologue_is_fenced_by_an_absent_control_store',
    'test_graph_controller.LifecycleBoundaryTests.test_finite_p_namespace_still_requires_exact_task_ceiling',
    'test_graph_authorities.OwnerEvidenceTransportTests.test_fixed_get_facade_preserves_status_and_refuses_writes_or_truncation',
    'test_graph_authorities.OwnerEvidenceTransportTests.test_closed_pr_settlement_binds_both_parents_routes_and_single_parent_bytes',
])

HANDLERS['GRAPH-COMPLETION'][3].extend('test_graph_authorities.LocalControlLineageTests.' + name for name in ('test_exact_owned_state_publication_reuses_origin', 'test_unowned_control_commit_refuses', 'test_source_edit_revert_is_not_control_lineage', 'test_forged_beforeimage_refuses', 'test_mode_change_refuses', 'test_duplicate_owner_refuses', 'test_actual_producer_replay_failure_refuses', 'test_retained_evidence_mutation_during_replay_refuses'))

HANDLERS['H1-HARNESS'][0].append('test_graph_completion.HarnessAggregateTests.test_full_dynamic_inventory_keeps_each_adverse_outcome')

HANDLERS['H1-HARNESS'][1].append('test_graph_completion.HarnessNativeBindingTests.test_native_receipt_cannot_move_between_cases_recipes_or_adversaries')
