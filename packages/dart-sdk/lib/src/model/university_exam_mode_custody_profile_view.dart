//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_exam_mode_custody_profile_view.g.dart';

/// UniversityExamModeCustodyProfileView
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [examMode]
/// * [profileVersion]
/// * [custodyRef]
/// * [identityRef]
/// * [accessibleParticipationRef]
/// * [timingRef]
/// * [submissionReceiptRef]
/// * [interruptionRecoveryRef]
/// * [recordedBy]
/// * [intentId]
/// * [createdAt]
@BuiltValue()
abstract class UniversityExamModeCustodyProfileView
    implements
        Built<
          UniversityExamModeCustodyProfileView,
          UniversityExamModeCustodyProfileViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'exam_mode')
  String get examMode;

  @BuiltValueField(wireName: r'profile_version')
  int get profileVersion;

  @BuiltValueField(wireName: r'custody_ref')
  String get custodyRef;

  @BuiltValueField(wireName: r'identity_ref')
  String get identityRef;

  @BuiltValueField(wireName: r'accessible_participation_ref')
  String get accessibleParticipationRef;

  @BuiltValueField(wireName: r'timing_ref')
  String get timingRef;

  @BuiltValueField(wireName: r'submission_receipt_ref')
  String get submissionReceiptRef;

  @BuiltValueField(wireName: r'interruption_recovery_ref')
  String get interruptionRecoveryRef;

  @BuiltValueField(wireName: r'recorded_by')
  String get recordedBy;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  UniversityExamModeCustodyProfileView._();

  factory UniversityExamModeCustodyProfileView([
    void updates(UniversityExamModeCustodyProfileViewBuilder b),
  ]) = _$UniversityExamModeCustodyProfileView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityExamModeCustodyProfileViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityExamModeCustodyProfileView> get serializer =>
      _$UniversityExamModeCustodyProfileViewSerializer();
}

class _$UniversityExamModeCustodyProfileViewSerializer
    implements PrimitiveSerializer<UniversityExamModeCustodyProfileView> {
  @override
  final Iterable<Type> types = const [
    UniversityExamModeCustodyProfileView,
    _$UniversityExamModeCustodyProfileView,
  ];

  @override
  final String wireName = r'UniversityExamModeCustodyProfileView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityExamModeCustodyProfileView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'exam_mode';
    yield serializers.serialize(
      object.examMode,
      specifiedType: const FullType(String),
    );
    yield r'profile_version';
    yield serializers.serialize(
      object.profileVersion,
      specifiedType: const FullType(int),
    );
    yield r'custody_ref';
    yield serializers.serialize(
      object.custodyRef,
      specifiedType: const FullType(String),
    );
    yield r'identity_ref';
    yield serializers.serialize(
      object.identityRef,
      specifiedType: const FullType(String),
    );
    yield r'accessible_participation_ref';
    yield serializers.serialize(
      object.accessibleParticipationRef,
      specifiedType: const FullType(String),
    );
    yield r'timing_ref';
    yield serializers.serialize(
      object.timingRef,
      specifiedType: const FullType(String),
    );
    yield r'submission_receipt_ref';
    yield serializers.serialize(
      object.submissionReceiptRef,
      specifiedType: const FullType(String),
    );
    yield r'interruption_recovery_ref';
    yield serializers.serialize(
      object.interruptionRecoveryRef,
      specifiedType: const FullType(String),
    );
    yield r'recorded_by';
    yield serializers.serialize(
      object.recordedBy,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityExamModeCustodyProfileView object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required UniversityExamModeCustodyProfileViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'exam_mode':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.examMode = valueDes;
          break;
        case r'profile_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.profileVersion = valueDes;
          break;
        case r'custody_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.custodyRef = valueDes;
          break;
        case r'identity_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.identityRef = valueDes;
          break;
        case r'accessible_participation_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.accessibleParticipationRef = valueDes;
          break;
        case r'timing_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.timingRef = valueDes;
          break;
        case r'submission_receipt_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.submissionReceiptRef = valueDes;
          break;
        case r'interruption_recovery_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.interruptionRecoveryRef = valueDes;
          break;
        case r'recorded_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recordedBy = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityExamModeCustodyProfileView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityExamModeCustodyProfileViewBuilder();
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
