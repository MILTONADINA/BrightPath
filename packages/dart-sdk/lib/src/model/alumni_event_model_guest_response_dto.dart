//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_event_model_guest_response_dto.g.dart';

/// AlumniEventModelGuestResponseDto
///
/// Properties:
/// * [id]
/// * [displayName]
/// * [state]
@BuiltValue()
abstract class AlumniEventModelGuestResponseDto
    implements
        Built<
          AlumniEventModelGuestResponseDto,
          AlumniEventModelGuestResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'display_name')
  String get displayName;

  @BuiltValueField(wireName: r'state')
  String get state;

  AlumniEventModelGuestResponseDto._();

  factory AlumniEventModelGuestResponseDto([
    void updates(AlumniEventModelGuestResponseDtoBuilder b),
  ]) = _$AlumniEventModelGuestResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniEventModelGuestResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniEventModelGuestResponseDto> get serializer =>
      _$AlumniEventModelGuestResponseDtoSerializer();
}

class _$AlumniEventModelGuestResponseDtoSerializer
    implements PrimitiveSerializer<AlumniEventModelGuestResponseDto> {
  @override
  final Iterable<Type> types = const [
    AlumniEventModelGuestResponseDto,
    _$AlumniEventModelGuestResponseDto,
  ];

  @override
  final String wireName = r'AlumniEventModelGuestResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniEventModelGuestResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'display_name';
    yield serializers.serialize(
      object.displayName,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniEventModelGuestResponseDto object, {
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
    required AlumniEventModelGuestResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'display_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.displayName = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.state = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniEventModelGuestResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniEventModelGuestResponseDtoBuilder();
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
