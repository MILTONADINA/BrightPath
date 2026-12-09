//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/custody_event_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alighting_response_dto.g.dart';

/// AlightingResponseDto
///
/// Properties:
/// * [event]
/// * [state]
/// * [duplicate] - True when the one prior transition was returned
/// * [message] - Shown while a handover is uncertain
@BuiltValue()
abstract class AlightingResponseDto
    implements Built<AlightingResponseDto, AlightingResponseDtoBuilder> {
  @BuiltValueField(wireName: r'event')
  CustodyEventDto get event;

  @BuiltValueField(wireName: r'state')
  AlightingResponseDtoStateEnum get state;
  // enum stateEnum {  alighted,  uncertain,  };

  /// True when the one prior transition was returned
  @BuiltValueField(wireName: r'duplicate')
  bool get duplicate;

  /// Shown while a handover is uncertain
  @BuiltValueField(wireName: r'message')
  String? get message;

  AlightingResponseDto._();

  factory AlightingResponseDto([void updates(AlightingResponseDtoBuilder b)]) =
      _$AlightingResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlightingResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlightingResponseDto> get serializer =>
      _$AlightingResponseDtoSerializer();
}

class _$AlightingResponseDtoSerializer
    implements PrimitiveSerializer<AlightingResponseDto> {
  @override
  final Iterable<Type> types = const [
    AlightingResponseDto,
    _$AlightingResponseDto,
  ];

  @override
  final String wireName = r'AlightingResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlightingResponseDto object, {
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
      specifiedType: const FullType(AlightingResponseDtoStateEnum),
    );
    yield r'duplicate';
    yield serializers.serialize(
      object.duplicate,
      specifiedType: const FullType(bool),
    );
    yield r'message';
    yield object.message == null
        ? null
        : serializers.serialize(
            object.message,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlightingResponseDto object, {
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
    required AlightingResponseDtoBuilder result,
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
                      AlightingResponseDtoStateEnum,
                    ),
                  )
                  as AlightingResponseDtoStateEnum;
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
        case r'message':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.message = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlightingResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlightingResponseDtoBuilder();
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

class AlightingResponseDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'alighted')
  static const AlightingResponseDtoStateEnum alighted =
      _$alightingResponseDtoStateEnum_alighted;
  @BuiltValueEnumConst(wireName: r'uncertain')
  static const AlightingResponseDtoStateEnum uncertain =
      _$alightingResponseDtoStateEnum_uncertain;

  static Serializer<AlightingResponseDtoStateEnum> get serializer =>
      _$alightingResponseDtoStateEnumSerializer;

  const AlightingResponseDtoStateEnum._(String name) : super(name);

  static BuiltSet<AlightingResponseDtoStateEnum> get values =>
      _$alightingResponseDtoStateEnumValues;
  static AlightingResponseDtoStateEnum valueOf(String name) =>
      _$alightingResponseDtoStateEnumValueOf(name);
}
