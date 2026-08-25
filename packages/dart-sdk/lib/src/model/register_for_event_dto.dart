//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'register_for_event_dto.g.dart';

/// RegisterForEventDto
///
/// Properties:
/// * [alumniId] - Alumni ID to register
@BuiltValue()
abstract class RegisterForEventDto
    implements Built<RegisterForEventDto, RegisterForEventDtoBuilder> {
  /// Alumni ID to register
  @BuiltValueField(wireName: r'alumniId')
  String get alumniId;

  RegisterForEventDto._();

  factory RegisterForEventDto([void updates(RegisterForEventDtoBuilder b)]) =
      _$RegisterForEventDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RegisterForEventDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RegisterForEventDto> get serializer =>
      _$RegisterForEventDtoSerializer();
}

class _$RegisterForEventDtoSerializer
    implements PrimitiveSerializer<RegisterForEventDto> {
  @override
  final Iterable<Type> types = const [
    RegisterForEventDto,
    _$RegisterForEventDto,
  ];

  @override
  final String wireName = r'RegisterForEventDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RegisterForEventDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'alumniId';
    yield serializers.serialize(
      object.alumniId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RegisterForEventDto object, {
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
    required RegisterForEventDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'alumniId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.alumniId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RegisterForEventDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RegisterForEventDtoBuilder();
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
