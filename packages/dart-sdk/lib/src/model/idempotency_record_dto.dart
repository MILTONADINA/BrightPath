//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'idempotency_record_dto.g.dart';

/// IdempotencyRecordDto
///
/// Properties:
/// * [key] - Idempotency key (client-generated)
/// * [tenantId] - Deprecated — ignored; tenant from JWT
/// * [result] - Result payload to memoize
@BuiltValue()
abstract class IdempotencyRecordDto
    implements Built<IdempotencyRecordDto, IdempotencyRecordDtoBuilder> {
  /// Idempotency key (client-generated)
  @BuiltValueField(wireName: r'key')
  String get key;

  /// Deprecated — ignored; tenant from JWT
  @BuiltValueField(wireName: r'tenant_id')
  String? get tenantId;

  /// Result payload to memoize
  @BuiltValueField(wireName: r'result')
  JsonObject? get result;

  IdempotencyRecordDto._();

  factory IdempotencyRecordDto([void updates(IdempotencyRecordDtoBuilder b)]) =
      _$IdempotencyRecordDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IdempotencyRecordDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IdempotencyRecordDto> get serializer =>
      _$IdempotencyRecordDtoSerializer();
}

class _$IdempotencyRecordDtoSerializer
    implements PrimitiveSerializer<IdempotencyRecordDto> {
  @override
  final Iterable<Type> types = const [
    IdempotencyRecordDto,
    _$IdempotencyRecordDto,
  ];

  @override
  final String wireName = r'IdempotencyRecordDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IdempotencyRecordDto object, {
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
    if (object.result != null) {
      yield r'result';
      yield serializers.serialize(
        object.result,
        specifiedType: const FullType(JsonObject),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    IdempotencyRecordDto object, {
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
    required IdempotencyRecordDtoBuilder result,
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
        case r'result':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.result = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IdempotencyRecordDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IdempotencyRecordDtoBuilder();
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
