//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'durable_process_retract_message_dto.g.dart';

/// DurableProcessRetractMessageDto
///
/// Properties:
/// * [intentId]
@BuiltValue()
abstract class DurableProcessRetractMessageDto
    implements
        Built<
          DurableProcessRetractMessageDto,
          DurableProcessRetractMessageDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  DurableProcessRetractMessageDto._();

  factory DurableProcessRetractMessageDto([
    void updates(DurableProcessRetractMessageDtoBuilder b),
  ]) = _$DurableProcessRetractMessageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DurableProcessRetractMessageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DurableProcessRetractMessageDto> get serializer =>
      _$DurableProcessRetractMessageDtoSerializer();
}

class _$DurableProcessRetractMessageDtoSerializer
    implements PrimitiveSerializer<DurableProcessRetractMessageDto> {
  @override
  final Iterable<Type> types = const [
    DurableProcessRetractMessageDto,
    _$DurableProcessRetractMessageDto,
  ];

  @override
  final String wireName = r'DurableProcessRetractMessageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DurableProcessRetractMessageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DurableProcessRetractMessageDto object, {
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
    required DurableProcessRetractMessageDtoBuilder result,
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DurableProcessRetractMessageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DurableProcessRetractMessageDtoBuilder();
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
