//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'idempotency_check_dto.g.dart';

/// IdempotencyCheckDto
///
/// Properties:
/// * [key] - Idempotency key (client-generated)
/// * [tenantId] - Deprecated — ignored; tenant from JWT
@BuiltValue()
abstract class IdempotencyCheckDto
    implements Built<IdempotencyCheckDto, IdempotencyCheckDtoBuilder> {
  /// Idempotency key (client-generated)
  @BuiltValueField(wireName: r'key')
  String get key;

  /// Deprecated — ignored; tenant from JWT
  @BuiltValueField(wireName: r'tenant_id')
  String? get tenantId;

  IdempotencyCheckDto._();

  factory IdempotencyCheckDto([void updates(IdempotencyCheckDtoBuilder b)]) =
      _$IdempotencyCheckDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IdempotencyCheckDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IdempotencyCheckDto> get serializer =>
      _$IdempotencyCheckDtoSerializer();
}

class _$IdempotencyCheckDtoSerializer
    implements PrimitiveSerializer<IdempotencyCheckDto> {
  @override
  final Iterable<Type> types = const [
    IdempotencyCheckDto,
    _$IdempotencyCheckDto,
  ];

  @override
  final String wireName = r'IdempotencyCheckDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IdempotencyCheckDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'key';
    yield serializers.serialize(
      object.key,
      specifiedType: const FullType(String),
    );
    if (object.tenantId != null) {
      yield r'tenant_id';
      yield serializers.serialize(
        object.tenantId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    IdempotencyCheckDto object, {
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
    required IdempotencyCheckDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.key = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IdempotencyCheckDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IdempotencyCheckDtoBuilder();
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
