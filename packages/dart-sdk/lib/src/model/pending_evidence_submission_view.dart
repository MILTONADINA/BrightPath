//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'pending_evidence_submission_view.g.dart';

/// PendingEvidenceSubmissionView
///
/// Properties:
/// * [submissionId]
/// * [subjectKey]
/// * [policyVersionRef]
/// * [reason]
/// * [submittedBy]
/// * [snapshotAt]
/// * [expiresAt]
@BuiltValue()
abstract class PendingEvidenceSubmissionView
    implements
        Built<PendingEvidenceSubmissionView,
            PendingEvidenceSubmissionViewBuilder> {
  @BuiltValueField(wireName: r'submission_id')
  String get submissionId;

  @BuiltValueField(wireName: r'subject_key')
  String get subjectKey;

  @BuiltValueField(wireName: r'policy_version_ref')
  String get policyVersionRef;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'submitted_by')
  String get submittedBy;

  @BuiltValueField(wireName: r'snapshot_at')
  DateTime get snapshotAt;

  @BuiltValueField(wireName: r'expires_at')
  DateTime get expiresAt;

  PendingEvidenceSubmissionView._();

  factory PendingEvidenceSubmissionView(
          [void updates(PendingEvidenceSubmissionViewBuilder b)]) =
      _$PendingEvidenceSubmissionView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PendingEvidenceSubmissionViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PendingEvidenceSubmissionView> get serializer =>
      _$PendingEvidenceSubmissionViewSerializer();
}

class _$PendingEvidenceSubmissionViewSerializer
    implements PrimitiveSerializer<PendingEvidenceSubmissionView> {
  @override
  final Iterable<Type> types = const [
    PendingEvidenceSubmissionView,
    _$PendingEvidenceSubmissionView
  ];

  @override
  final String wireName = r'PendingEvidenceSubmissionView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PendingEvidenceSubmissionView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'submission_id';
    yield serializers.serialize(
      object.submissionId,
      specifiedType: const FullType(String),
    );
    yield r'subject_key';
    yield serializers.serialize(
      object.subjectKey,
      specifiedType: const FullType(String),
    );
    yield r'policy_version_ref';
    yield serializers.serialize(
      object.policyVersionRef,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'submitted_by';
    yield serializers.serialize(
      object.submittedBy,
      specifiedType: const FullType(String),
    );
    yield r'snapshot_at';
    yield serializers.serialize(
      object.snapshotAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PendingEvidenceSubmissionView object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required PendingEvidenceSubmissionViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'submission_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.submissionId = valueDes;
          break;
        case r'subject_key':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.subjectKey = valueDes;
          break;
        case r'policy_version_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.policyVersionRef = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'submitted_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.submittedBy = valueDes;
          break;
        case r'snapshot_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.snapshotAt = valueDes;
          break;
        case r'expires_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.expiresAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PendingEvidenceSubmissionView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PendingEvidenceSubmissionViewBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}
