//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_sports_event_dto.g.dart';

/// UpdateSportsEventDto
///
/// Properties:
/// * [result] - Result (e.g., Won, Lost, Draw)
/// * [score] - Final score
@BuiltValue()
abstract class UpdateSportsEventDto
    implements Built<UpdateSportsEventDto, UpdateSportsEventDtoBuilder> {
  /// Result (e.g., Won, Lost, Draw)
  @BuiltValueField(wireName: r'result')
  String? get result;

  /// Final score
  @BuiltValueField(wireName: r'score')
  String? get score;

  UpdateSportsEventDto._();

  factory UpdateSportsEventDto([void updates(UpdateSportsEventDtoBuilder b)]) =
      _$UpdateSportsEventDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateSportsEventDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateSportsEventDto> get serializer =>
      _$UpdateSportsEventDtoSerializer();
}

class _$UpdateSportsEventDtoSerializer
    implements PrimitiveSerializer<UpdateSportsEventDto> {
  @override
  final Iterable<Type> types = const [
    UpdateSportsEventDto,
    _$UpdateSportsEventDto,
  ];

  @override
  final String wireName = r'UpdateSportsEventDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateSportsEventDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.result != null) {
      yield r'result';
      yield serializers.serialize(
        object.result,
        specifiedType: const FullType(String),
      );
    }
    if (object.score != null) {
      yield r'score';
      yield serializers.serialize(
        object.score,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateSportsEventDto object, {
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
    required UpdateSportsEventDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'result':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.result = valueDes;
          break;
        case r'score':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.score = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateSportsEventDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateSportsEventDtoBuilder();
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
