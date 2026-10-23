//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'participant_profile_dto.g.dart';

/// ParticipantProfileDto
///
/// Properties:
/// * [fullName]
@BuiltValue()
abstract class ParticipantProfileDto
    implements Built<ParticipantProfileDto, ParticipantProfileDtoBuilder> {
  @BuiltValueField(wireName: r'full_name')
  String? get fullName;

  ParticipantProfileDto._();

  factory ParticipantProfileDto([
    void updates(ParticipantProfileDtoBuilder b),
  ]) = _$ParticipantProfileDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ParticipantProfileDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ParticipantProfileDto> get serializer =>
      _$ParticipantProfileDtoSerializer();
}

class _$ParticipantProfileDtoSerializer
    implements PrimitiveSerializer<ParticipantProfileDto> {
  @override
  final Iterable<Type> types = const [
    ParticipantProfileDto,
    _$ParticipantProfileDto,
  ];

  @override
  final String wireName = r'ParticipantProfileDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ParticipantProfileDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'full_name';
    yield object.fullName == null
        ? null
        : serializers.serialize(
            object.fullName,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    ParticipantProfileDto object, {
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
    required ParticipantProfileDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'full_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.fullName = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ParticipantProfileDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ParticipantProfileDtoBuilder();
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
