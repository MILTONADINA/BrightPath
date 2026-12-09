//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'durable_process_edit_message_dto.g.dart';

/// DurableProcessEditMessageDto
///
/// Properties:
/// * [body]
/// * [baseVersion] - Version the edit was based on
/// * [intentId]
@BuiltValue()
abstract class DurableProcessEditMessageDto
    implements
        Built<
          DurableProcessEditMessageDto,
          DurableProcessEditMessageDtoBuilder
        > {
  @BuiltValueField(wireName: r'body')
  String get body;

  /// Version the edit was based on
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  DurableProcessEditMessageDto._();

  factory DurableProcessEditMessageDto([
    void updates(DurableProcessEditMessageDtoBuilder b),
  ]) = _$DurableProcessEditMessageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DurableProcessEditMessageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DurableProcessEditMessageDto> get serializer =>
      _$DurableProcessEditMessageDtoSerializer();
}

class _$DurableProcessEditMessageDtoSerializer
    implements PrimitiveSerializer<DurableProcessEditMessageDto> {
  @override
  final Iterable<Type> types = const [
    DurableProcessEditMessageDto,
    _$DurableProcessEditMessageDto,
  ];

  @override
  final String wireName = r'DurableProcessEditMessageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DurableProcessEditMessageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'body';
    yield serializers.serialize(
      object.body,
      specifiedType: const FullType(String),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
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
    DurableProcessEditMessageDto object, {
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
    required DurableProcessEditMessageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'body':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.body = valueDes;
          break;
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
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
  DurableProcessEditMessageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DurableProcessEditMessageDtoBuilder();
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
