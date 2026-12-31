//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_evidence_submitted_view.g.dart';

/// AlumniEvidenceSubmittedView
///
/// Properties:
/// * [submissionId]
/// * [subjectKey]
/// * [policyVersionRef]
/// * [replayed]
@BuiltValue()
abstract class AlumniEvidenceSubmittedView
    implements
        Built<AlumniEvidenceSubmittedView, AlumniEvidenceSubmittedViewBuilder> {
  @BuiltValueField(wireName: r'submission_id')
  String get submissionId;

  @BuiltValueField(wireName: r'subject_key')
  String get subjectKey;

  @BuiltValueField(wireName: r'policy_version_ref')
  String get policyVersionRef;

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  AlumniEvidenceSubmittedView._();

  factory AlumniEvidenceSubmittedView(
          [void updates(AlumniEvidenceSubmittedViewBuilder b)]) =
      _$AlumniEvidenceSubmittedView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniEvidenceSubmittedViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniEvidenceSubmittedView> get serializer =>
      _$AlumniEvidenceSubmittedViewSerializer();
}

class _$AlumniEvidenceSubmittedViewSerializer
    implements PrimitiveSerializer<AlumniEvidenceSubmittedView> {
  @override
  final Iterable<Type> types = const [
    AlumniEvidenceSubmittedView,
    _$AlumniEvidenceSubmittedView
  ];

  @override
  final String wireName = r'AlumniEvidenceSubmittedView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniEvidenceSubmittedView object, {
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
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniEvidenceSubmittedView object, {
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
    required AlumniEvidenceSubmittedViewBuilder result,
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
        case r'replayed':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.replayed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniEvidenceSubmittedView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniEvidenceSubmittedViewBuilder();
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
