//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'security_ops_work_order_assign_dto.g.dart';

/// SecurityOpsWorkOrderAssignDto
///
/// Properties:
/// * [intentId]
/// * [assigneeId] - Assignee in the same school
@BuiltValue()
abstract class SecurityOpsWorkOrderAssignDto
    implements
        Built<
          SecurityOpsWorkOrderAssignDto,
          SecurityOpsWorkOrderAssignDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Assignee in the same school
  @BuiltValueField(wireName: r'assignee_id')
  String get assigneeId;

  SecurityOpsWorkOrderAssignDto._();

  factory SecurityOpsWorkOrderAssignDto([
    void updates(SecurityOpsWorkOrderAssignDtoBuilder b),
  ]) = _$SecurityOpsWorkOrderAssignDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SecurityOpsWorkOrderAssignDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SecurityOpsWorkOrderAssignDto> get serializer =>
      _$SecurityOpsWorkOrderAssignDtoSerializer();
}

class _$SecurityOpsWorkOrderAssignDtoSerializer
    implements PrimitiveSerializer<SecurityOpsWorkOrderAssignDto> {
  @override
  final Iterable<Type> types = const [
    SecurityOpsWorkOrderAssignDto,
    _$SecurityOpsWorkOrderAssignDto,
  ];

  @override
  final String wireName = r'SecurityOpsWorkOrderAssignDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SecurityOpsWorkOrderAssignDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'assignee_id';
    yield serializers.serialize(
      object.assigneeId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SecurityOpsWorkOrderAssignDto object, {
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
    required SecurityOpsWorkOrderAssignDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'assignee_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assigneeId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SecurityOpsWorkOrderAssignDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SecurityOpsWorkOrderAssignDtoBuilder();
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
