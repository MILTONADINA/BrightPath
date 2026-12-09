//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/custody_event_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'boarding_response_dto.g.dart';

/// BoardingResponseDto
///
/// Properties:
/// * [event]
/// * [duplicate] - True when the learner was already recorded as boarded
/// * [physicalHeadcountRequired] - Always true: the app never replaces the physical headcount
/// * [headcountPrompt]
@BuiltValue()
abstract class BoardingResponseDto
    implements Built<BoardingResponseDto, BoardingResponseDtoBuilder> {
  @BuiltValueField(wireName: r'event')
  CustodyEventDto get event;

  /// True when the learner was already recorded as boarded
  @BuiltValueField(wireName: r'duplicate')
  bool get duplicate;

  /// Always true: the app never replaces the physical headcount
  @BuiltValueField(wireName: r'physicalHeadcountRequired')
  bool get physicalHeadcountRequired;

  @BuiltValueField(wireName: r'headcountPrompt')
  String get headcountPrompt;

  BoardingResponseDto._();

  factory BoardingResponseDto([void updates(BoardingResponseDtoBuilder b)]) =
      _$BoardingResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BoardingResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BoardingResponseDto> get serializer =>
      _$BoardingResponseDtoSerializer();
}

class _$BoardingResponseDtoSerializer
    implements PrimitiveSerializer<BoardingResponseDto> {
  @override
  final Iterable<Type> types = const [
    BoardingResponseDto,
    _$BoardingResponseDto,
  ];

  @override
  final String wireName = r'BoardingResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BoardingResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'event';
    yield serializers.serialize(
      object.event,
      specifiedType: const FullType(CustodyEventDto),
    );
    yield r'duplicate';
    yield serializers.serialize(
      object.duplicate,
      specifiedType: const FullType(bool),
    );
    yield r'physicalHeadcountRequired';
    yield serializers.serialize(
      object.physicalHeadcountRequired,
      specifiedType: const FullType(bool),
    );
    yield r'headcountPrompt';
    yield serializers.serialize(
      object.headcountPrompt,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BoardingResponseDto object, {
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
    required BoardingResponseDtoBuilder result,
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
        case r'duplicate':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.duplicate = valueDes;
          break;
        case r'physicalHeadcountRequired':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.physicalHeadcountRequired = valueDes;
          break;
        case r'headcountPrompt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.headcountPrompt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BoardingResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BoardingResponseDtoBuilder();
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
