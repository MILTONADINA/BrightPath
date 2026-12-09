//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_exam_grading_policy_view.g.dart';

/// UniversityExamGradingPolicyView
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [policyVersion]
/// * [moderationRequired]
/// * [boardApprovalRequired]
/// * [separationRequired]
/// * [intentId]
/// * [configuredBy]
/// * [createdAt]
@BuiltValue()
abstract class UniversityExamGradingPolicyView
    implements
        Built<
          UniversityExamGradingPolicyView,
          UniversityExamGradingPolicyViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'policy_version')
  int get policyVersion;

  @BuiltValueField(wireName: r'moderation_required')
  bool get moderationRequired;

  @BuiltValueField(wireName: r'board_approval_required')
  bool get boardApprovalRequired;

  @BuiltValueField(wireName: r'separation_required')
  bool get separationRequired;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'configured_by')
  String get configuredBy;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  UniversityExamGradingPolicyView._();

  factory UniversityExamGradingPolicyView([
    void updates(UniversityExamGradingPolicyViewBuilder b),
  ]) = _$UniversityExamGradingPolicyView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityExamGradingPolicyViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityExamGradingPolicyView> get serializer =>
      _$UniversityExamGradingPolicyViewSerializer();
}

class _$UniversityExamGradingPolicyViewSerializer
    implements PrimitiveSerializer<UniversityExamGradingPolicyView> {
  @override
  final Iterable<Type> types = const [
    UniversityExamGradingPolicyView,
    _$UniversityExamGradingPolicyView,
  ];

  @override
  final String wireName = r'UniversityExamGradingPolicyView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityExamGradingPolicyView object, {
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
    yield r'moderation_required';
    yield serializers.serialize(
      object.moderationRequired,
      specifiedType: const FullType(bool),
    );
    yield r'board_approval_required';
    yield serializers.serialize(
      object.boardApprovalRequired,
      specifiedType: const FullType(bool),
    );
    yield r'separation_required';
    yield serializers.serialize(
      object.separationRequired,
      specifiedType: const FullType(bool),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'configured_by';
    yield serializers.serialize(
      object.configuredBy,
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
    UniversityExamGradingPolicyView object, {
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
    required UniversityExamGradingPolicyViewBuilder result,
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
        case r'moderation_required':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.moderationRequired = valueDes;
          break;
        case r'board_approval_required':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.boardApprovalRequired = valueDes;
          break;
        case r'separation_required':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.separationRequired = valueDes;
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
        case r'configured_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.configuredBy = valueDes;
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
  UniversityExamGradingPolicyView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityExamGradingPolicyViewBuilder();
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
