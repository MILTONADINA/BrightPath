//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tenancy_lifecycle_school_move_response_dto.g.dart';

/// TenancyLifecycleSchoolMoveResponseDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId] - Leaf organization moved
/// * [fromParentId]
/// * [toParentId]
/// * [reason]
/// * [intentId]
/// * [actorId]
/// * [createdAt]
@BuiltValue()
abstract class TenancyLifecycleSchoolMoveResponseDto
    implements
        Built<
          TenancyLifecycleSchoolMoveResponseDto,
          TenancyLifecycleSchoolMoveResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  /// Leaf organization moved
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'from_parent_id')
  String get fromParentId;

  @BuiltValueField(wireName: r'to_parent_id')
  String get toParentId;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'actor_id')
  String get actorId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  TenancyLifecycleSchoolMoveResponseDto._();

  factory TenancyLifecycleSchoolMoveResponseDto([
    void updates(TenancyLifecycleSchoolMoveResponseDtoBuilder b),
  ]) = _$TenancyLifecycleSchoolMoveResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TenancyLifecycleSchoolMoveResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TenancyLifecycleSchoolMoveResponseDto> get serializer =>
      _$TenancyLifecycleSchoolMoveResponseDtoSerializer();
}

class _$TenancyLifecycleSchoolMoveResponseDtoSerializer
    implements PrimitiveSerializer<TenancyLifecycleSchoolMoveResponseDto> {
  @override
  final Iterable<Type> types = const [
    TenancyLifecycleSchoolMoveResponseDto,
    _$TenancyLifecycleSchoolMoveResponseDto,
  ];

  @override
  final String wireName = r'TenancyLifecycleSchoolMoveResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TenancyLifecycleSchoolMoveResponseDto object, {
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
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'from_parent_id';
    yield serializers.serialize(
      object.fromParentId,
      specifiedType: const FullType(String),
    );
    yield r'to_parent_id';
    yield serializers.serialize(
      object.toParentId,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'actor_id';
    yield serializers.serialize(
      object.actorId,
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
    TenancyLifecycleSchoolMoveResponseDto object, {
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
    required TenancyLifecycleSchoolMoveResponseDtoBuilder result,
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'from_parent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.fromParentId = valueDes;
          break;
        case r'to_parent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.toParentId = valueDes;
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
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'actor_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.actorId = valueDes;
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
  TenancyLifecycleSchoolMoveResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TenancyLifecycleSchoolMoveResponseDtoBuilder();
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
