//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_exam_invigilator_policy_view.g.dart';

/// UniversityExamInvigilatorPolicyView
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [policyVersion]
/// * [acknowledgmentRequired]
/// * [reason]
/// * [recordedBy]
/// * [intentId]
/// * [createdAt]
@BuiltValue()
abstract class UniversityExamInvigilatorPolicyView
    implements
        Built<
          UniversityExamInvigilatorPolicyView,
          UniversityExamInvigilatorPolicyViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'policy_version')
  int get policyVersion;

  @BuiltValueField(wireName: r'acknowledgment_required')
  bool get acknowledgmentRequired;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'recorded_by')
  String get recordedBy;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  UniversityExamInvigilatorPolicyView._();

  factory UniversityExamInvigilatorPolicyView([
    void updates(UniversityExamInvigilatorPolicyViewBuilder b),
  ]) = _$UniversityExamInvigilatorPolicyView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityExamInvigilatorPolicyViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityExamInvigilatorPolicyView> get serializer =>
      _$UniversityExamInvigilatorPolicyViewSerializer();
}

class _$UniversityExamInvigilatorPolicyViewSerializer
    implements PrimitiveSerializer<UniversityExamInvigilatorPolicyView> {
  @override
  final Iterable<Type> types = const [
    UniversityExamInvigilatorPolicyView,
    _$UniversityExamInvigilatorPolicyView,
  ];

  @override
  final String wireName = r'UniversityExamInvigilatorPolicyView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityExamInvigilatorPolicyView object, {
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
    yield r'acknowledgment_required';
    yield serializers.serialize(
      object.acknowledgmentRequired,
      specifiedType: const FullType(bool),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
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
    UniversityExamInvigilatorPolicyView object, {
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
    required UniversityExamInvigilatorPolicyViewBuilder result,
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
        case r'acknowledgment_required':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.acknowledgmentRequired = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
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
  UniversityExamInvigilatorPolicyView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityExamInvigilatorPolicyViewBuilder();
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
