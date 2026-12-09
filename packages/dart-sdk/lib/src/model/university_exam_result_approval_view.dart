//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_exam_result_approval_view.g.dart';

/// UniversityExamResultApprovalView
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [markId]
/// * [approvalKind]
/// * [actorUserId]
/// * [conflictCheck]
/// * [intentId]
/// * [createdAt]
@BuiltValue()
abstract class UniversityExamResultApprovalView
    implements
        Built<
          UniversityExamResultApprovalView,
          UniversityExamResultApprovalViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'mark_id')
  String get markId;

  @BuiltValueField(wireName: r'approval_kind')
  String get approvalKind;

  @BuiltValueField(wireName: r'actor_user_id')
  String get actorUserId;

  @BuiltValueField(wireName: r'conflict_check')
  String get conflictCheck;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  UniversityExamResultApprovalView._();

  factory UniversityExamResultApprovalView([
    void updates(UniversityExamResultApprovalViewBuilder b),
  ]) = _$UniversityExamResultApprovalView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityExamResultApprovalViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityExamResultApprovalView> get serializer =>
      _$UniversityExamResultApprovalViewSerializer();
}

class _$UniversityExamResultApprovalViewSerializer
    implements PrimitiveSerializer<UniversityExamResultApprovalView> {
  @override
  final Iterable<Type> types = const [
    UniversityExamResultApprovalView,
    _$UniversityExamResultApprovalView,
  ];

  @override
  final String wireName = r'UniversityExamResultApprovalView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityExamResultApprovalView object, {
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
    yield r'mark_id';
    yield serializers.serialize(
      object.markId,
      specifiedType: const FullType(String),
    );
    yield r'approval_kind';
    yield serializers.serialize(
      object.approvalKind,
      specifiedType: const FullType(String),
    );
    yield r'actor_user_id';
    yield serializers.serialize(
      object.actorUserId,
      specifiedType: const FullType(String),
    );
    yield r'conflict_check';
    yield serializers.serialize(
      object.conflictCheck,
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
    UniversityExamResultApprovalView object, {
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
    required UniversityExamResultApprovalViewBuilder result,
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
        case r'mark_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.markId = valueDes;
          break;
        case r'approval_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.approvalKind = valueDes;
          break;
        case r'actor_user_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.actorUserId = valueDes;
          break;
        case r'conflict_check':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.conflictCheck = valueDes;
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
  UniversityExamResultApprovalView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityExamResultApprovalViewBuilder();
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
