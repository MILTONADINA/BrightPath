//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'durable_process_reacquire_file_dto.g.dart';

/// DurableProcessReacquireFileDto
///
/// Properties:
/// * [offset] - Byte offset the client has durably acknowledged
/// * [intentId] - Client intent id of this reacquisition (FR-016). Replay safety is the offset CAS; the capability is never cached.
@BuiltValue()
abstract class DurableProcessReacquireFileDto
    implements
        Built<
          DurableProcessReacquireFileDto,
          DurableProcessReacquireFileDtoBuilder
        > {
  /// Byte offset the client has durably acknowledged
  @BuiltValueField(wireName: r'offset')
  num get offset;

  /// Client intent id of this reacquisition (FR-016). Replay safety is the offset CAS; the capability is never cached.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  DurableProcessReacquireFileDto._();

  factory DurableProcessReacquireFileDto([
    void updates(DurableProcessReacquireFileDtoBuilder b),
  ]) = _$DurableProcessReacquireFileDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DurableProcessReacquireFileDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DurableProcessReacquireFileDto> get serializer =>
      _$DurableProcessReacquireFileDtoSerializer();
}

class _$DurableProcessReacquireFileDtoSerializer
    implements PrimitiveSerializer<DurableProcessReacquireFileDto> {
  @override
  final Iterable<Type> types = const [
    DurableProcessReacquireFileDto,
    _$DurableProcessReacquireFileDto,
  ];

  @override
  final String wireName = r'DurableProcessReacquireFileDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DurableProcessReacquireFileDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'offset';
    yield serializers.serialize(
      object.offset,
      specifiedType: const FullType(num),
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
    DurableProcessReacquireFileDto object, {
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
    required DurableProcessReacquireFileDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'offset':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.offset = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DurableProcessReacquireFileDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DurableProcessReacquireFileDtoBuilder();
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
