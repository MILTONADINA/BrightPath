//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_event_model_location_ref_response_dto.g.dart';

/// AlumniEventModelLocationRefResponseDto
///
/// Properties:
/// * [locationRefId]
/// * [kind] - SCHOOL_VENUE
@BuiltValue()
abstract class AlumniEventModelLocationRefResponseDto
    implements
        Built<
          AlumniEventModelLocationRefResponseDto,
          AlumniEventModelLocationRefResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'location_ref_id')
  String get locationRefId;

  /// SCHOOL_VENUE
  @BuiltValueField(wireName: r'kind')
  String get kind;

  AlumniEventModelLocationRefResponseDto._();

  factory AlumniEventModelLocationRefResponseDto([
    void updates(AlumniEventModelLocationRefResponseDtoBuilder b),
  ]) = _$AlumniEventModelLocationRefResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniEventModelLocationRefResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniEventModelLocationRefResponseDto> get serializer =>
      _$AlumniEventModelLocationRefResponseDtoSerializer();
}

class _$AlumniEventModelLocationRefResponseDtoSerializer
    implements PrimitiveSerializer<AlumniEventModelLocationRefResponseDto> {
  @override
  final Iterable<Type> types = const [
    AlumniEventModelLocationRefResponseDto,
    _$AlumniEventModelLocationRefResponseDto,
  ];

  @override
  final String wireName = r'AlumniEventModelLocationRefResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniEventModelLocationRefResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'location_ref_id';
    yield serializers.serialize(
      object.locationRefId,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniEventModelLocationRefResponseDto object, {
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
    required AlumniEventModelLocationRefResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'location_ref_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.locationRefId = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.kind = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniEventModelLocationRefResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniEventModelLocationRefResponseDtoBuilder();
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
