//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/custody_event_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'handover_resolution_response_dto.g.dart';

/// HandoverResolutionResponseDto
///
/// Properties:
/// * [event]
/// * [state]
/// * [duplicate]
@BuiltValue()
abstract class HandoverResolutionResponseDto
    implements
        Built<
          HandoverResolutionResponseDto,
          HandoverResolutionResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'event')
  CustodyEventDto get event;

  @BuiltValueField(wireName: r'state')
  HandoverResolutionResponseDtoStateEnum get state;
  // enum stateEnum {  alighted,  };

  @BuiltValueField(wireName: r'duplicate')
  bool get duplicate;

  HandoverResolutionResponseDto._();

  factory HandoverResolutionResponseDto([
    void updates(HandoverResolutionResponseDtoBuilder b),
  ]) = _$HandoverResolutionResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(HandoverResolutionResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<HandoverResolutionResponseDto> get serializer =>
      _$HandoverResolutionResponseDtoSerializer();
}

class _$HandoverResolutionResponseDtoSerializer
    implements PrimitiveSerializer<HandoverResolutionResponseDto> {
  @override
  final Iterable<Type> types = const [
    HandoverResolutionResponseDto,
    _$HandoverResolutionResponseDto,
  ];

  @override
  final String wireName = r'HandoverResolutionResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    HandoverResolutionResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'event';
    yield serializers.serialize(
      object.event,
      specifiedType: const FullType(CustodyEventDto),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(HandoverResolutionResponseDtoStateEnum),
    );
    yield r'duplicate';
    yield serializers.serialize(
      object.duplicate,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    HandoverResolutionResponseDto object, {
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
    required HandoverResolutionResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'event':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(CustodyEventDto),
                  )
                  as CustodyEventDto;
          result.event.replace(valueDes);
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      HandoverResolutionResponseDtoStateEnum,
                    ),
                  )
                  as HandoverResolutionResponseDtoStateEnum;
          result.state = valueDes;
          break;
        case r'duplicate':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.duplicate = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  HandoverResolutionResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = HandoverResolutionResponseDtoBuilder();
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

class HandoverResolutionResponseDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'alighted')
  static const HandoverResolutionResponseDtoStateEnum alighted =
      _$handoverResolutionResponseDtoStateEnum_alighted;

  static Serializer<HandoverResolutionResponseDtoStateEnum> get serializer =>
      _$handoverResolutionResponseDtoStateEnumSerializer;

  const HandoverResolutionResponseDtoStateEnum._(String name) : super(name);

  static BuiltSet<HandoverResolutionResponseDtoStateEnum> get values =>
      _$handoverResolutionResponseDtoStateEnumValues;
  static HandoverResolutionResponseDtoStateEnum valueOf(String name) =>
      _$handoverResolutionResponseDtoStateEnumValueOf(name);
}
