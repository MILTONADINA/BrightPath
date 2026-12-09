//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_exam_eligibility_policy_view.g.dart';

/// UniversityExamEligibilityPolicyView
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [policyVersion]
/// * [ruleRefs]
/// * [noticeText]
/// * [recordedBy]
/// * [intentId]
/// * [createdAt]
@BuiltValue()
abstract class UniversityExamEligibilityPolicyView
    implements
        Built<
          UniversityExamEligibilityPolicyView,
          UniversityExamEligibilityPolicyViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'policy_version')
  int get policyVersion;

  @BuiltValueField(wireName: r'rule_refs')
  BuiltList<String> get ruleRefs;

  @BuiltValueField(wireName: r'notice_text')
  String get noticeText;

  @BuiltValueField(wireName: r'recorded_by')
  String get recordedBy;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  UniversityExamEligibilityPolicyView._();

  factory UniversityExamEligibilityPolicyView([
    void updates(UniversityExamEligibilityPolicyViewBuilder b),
  ]) = _$UniversityExamEligibilityPolicyView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityExamEligibilityPolicyViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityExamEligibilityPolicyView> get serializer =>
      _$UniversityExamEligibilityPolicyViewSerializer();
}

class _$UniversityExamEligibilityPolicyViewSerializer
    implements PrimitiveSerializer<UniversityExamEligibilityPolicyView> {
  @override
  final Iterable<Type> types = const [
    UniversityExamEligibilityPolicyView,
    _$UniversityExamEligibilityPolicyView,
  ];

  @override
  final String wireName = r'UniversityExamEligibilityPolicyView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityExamEligibilityPolicyView object, {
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
    yield r'policy_version';
    yield serializers.serialize(
      object.policyVersion,
      specifiedType: const FullType(int),
    );
    yield r'rule_refs';
    yield serializers.serialize(
      object.ruleRefs,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'notice_text';
    yield serializers.serialize(
      object.noticeText,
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
    UniversityExamEligibilityPolicyView object, {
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
    required UniversityExamEligibilityPolicyViewBuilder result,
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
        case r'policy_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.policyVersion = valueDes;
          break;
        case r'rule_refs':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.ruleRefs.replace(valueDes);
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
  UniversityExamEligibilityPolicyView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityExamEligibilityPolicyViewBuilder();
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
