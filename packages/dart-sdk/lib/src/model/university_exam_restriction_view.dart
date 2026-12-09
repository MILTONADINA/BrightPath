//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_exam_restriction_view.g.dart';

/// UniversityExamRestrictionView
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [registrationId]
/// * [policyVersion]
/// * [restrictionScope]
/// * [restrictionStatus]
/// * [noticeText]
/// * [approvalRef]
/// * [recordedBy]
/// * [intentId]
/// * [appealReason]
/// * [appealedBy]
/// * [appealIntentId]
/// * [createdAt]
@BuiltValue()
abstract class UniversityExamRestrictionView
    implements
        Built<
          UniversityExamRestrictionView,
          UniversityExamRestrictionViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'registration_id')
  String get registrationId;

  @BuiltValueField(wireName: r'policy_version')
  int get policyVersion;

  @BuiltValueField(wireName: r'restriction_scope')
  String get restrictionScope;

  @BuiltValueField(wireName: r'restriction_status')
  String get restrictionStatus;

  @BuiltValueField(wireName: r'notice_text')
  String get noticeText;

  @BuiltValueField(wireName: r'approval_ref')
  String get approvalRef;

  @BuiltValueField(wireName: r'recorded_by')
  String get recordedBy;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'appeal_reason')
  String? get appealReason;

  @BuiltValueField(wireName: r'appealed_by')
  String? get appealedBy;

  @BuiltValueField(wireName: r'appeal_intent_id')
  String? get appealIntentId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  UniversityExamRestrictionView._();

  factory UniversityExamRestrictionView([
    void updates(UniversityExamRestrictionViewBuilder b),
  ]) = _$UniversityExamRestrictionView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityExamRestrictionViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityExamRestrictionView> get serializer =>
      _$UniversityExamRestrictionViewSerializer();
}

class _$UniversityExamRestrictionViewSerializer
    implements PrimitiveSerializer<UniversityExamRestrictionView> {
  @override
  final Iterable<Type> types = const [
    UniversityExamRestrictionView,
    _$UniversityExamRestrictionView,
  ];

  @override
  final String wireName = r'UniversityExamRestrictionView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityExamRestrictionView object, {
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
    yield r'registration_id';
    yield serializers.serialize(
      object.registrationId,
      specifiedType: const FullType(String),
    );
    yield r'policy_version';
    yield serializers.serialize(
      object.policyVersion,
      specifiedType: const FullType(int),
    );
    yield r'restriction_scope';
    yield serializers.serialize(
      object.restrictionScope,
      specifiedType: const FullType(String),
    );
    yield r'restriction_status';
    yield serializers.serialize(
      object.restrictionStatus,
      specifiedType: const FullType(String),
    );
    yield r'notice_text';
    yield serializers.serialize(
      object.noticeText,
      specifiedType: const FullType(String),
    );
    yield r'approval_ref';
    yield serializers.serialize(
      object.approvalRef,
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
    yield r'appeal_reason';
    yield object.appealReason == null
        ? null
        : serializers.serialize(
            object.appealReason,
            specifiedType: const FullType.nullable(String),
          );
    yield r'appealed_by';
    yield object.appealedBy == null
        ? null
        : serializers.serialize(
            object.appealedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'appeal_intent_id';
    yield object.appealIntentId == null
        ? null
        : serializers.serialize(
            object.appealIntentId,
            specifiedType: const FullType.nullable(String),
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
    UniversityExamRestrictionView object, {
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
    required UniversityExamRestrictionViewBuilder result,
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
        case r'registration_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.registrationId = valueDes;
          break;
        case r'policy_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.policyVersion = valueDes;
          break;
        case r'restriction_scope':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.restrictionScope = valueDes;
          break;
        case r'restriction_status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.restrictionStatus = valueDes;
          break;
        case r'notice_text':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.noticeText = valueDes;
          break;
        case r'approval_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.approvalRef = valueDes;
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
        case r'appeal_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.appealReason = valueDes;
          break;
        case r'appealed_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.appealedBy = valueDes;
          break;
        case r'appeal_intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.appealIntentId = valueDes;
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
  UniversityExamRestrictionView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityExamRestrictionViewBuilder();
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
