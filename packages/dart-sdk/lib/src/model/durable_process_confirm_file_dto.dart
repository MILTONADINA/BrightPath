//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'durable_process_confirm_file_dto.g.dart';

/// DurableProcessConfirmFileDto
///
/// Properties:
/// * [bytes] - Exact byte length transferred
/// * [checksum] - Lower-case hex SHA-256 of the transferred bytes
/// * [intentId] - Client intent id (FR-016). Bound with the Idempotency-Key to this operation, caller and body; a replay with a different body is refused.
@BuiltValue()
abstract class DurableProcessConfirmFileDto
    implements
        Built<
          DurableProcessConfirmFileDto,
          DurableProcessConfirmFileDtoBuilder
        > {
  /// Exact byte length transferred
  @BuiltValueField(wireName: r'bytes')
  num get bytes;

  /// Lower-case hex SHA-256 of the transferred bytes
  @BuiltValueField(wireName: r'checksum')
  String get checksum;

  /// Client intent id (FR-016). Bound with the Idempotency-Key to this operation, caller and body; a replay with a different body is refused.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  DurableProcessConfirmFileDto._();

  factory DurableProcessConfirmFileDto([
    void updates(DurableProcessConfirmFileDtoBuilder b),
  ]) = _$DurableProcessConfirmFileDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DurableProcessConfirmFileDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DurableProcessConfirmFileDto> get serializer =>
      _$DurableProcessConfirmFileDtoSerializer();
}

class _$DurableProcessConfirmFileDtoSerializer
    implements PrimitiveSerializer<DurableProcessConfirmFileDto> {
  @override
  final Iterable<Type> types = const [
    DurableProcessConfirmFileDto,
    _$DurableProcessConfirmFileDto,
  ];

  @override
  final String wireName = r'DurableProcessConfirmFileDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DurableProcessConfirmFileDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'bytes';
    yield serializers.serialize(
      object.bytes,
      specifiedType: const FullType(num),
    );
    yield r'checksum';
    yield serializers.serialize(
      object.checksum,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DurableProcessConfirmFileDto object, {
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
    required DurableProcessConfirmFileDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'bytes':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.bytes = valueDes;
          break;
        case r'checksum':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.checksum = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DurableProcessConfirmFileDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DurableProcessConfirmFileDtoBuilder();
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
