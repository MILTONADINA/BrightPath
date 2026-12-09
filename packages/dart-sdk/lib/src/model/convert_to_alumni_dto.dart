//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'convert_to_alumni_dto.g.dart';

/// ConvertToAlumniDto
///
/// Properties:
/// * [graduationYear] - Graduation year
@BuiltValue()
abstract class ConvertToAlumniDto
    implements Built<ConvertToAlumniDto, ConvertToAlumniDtoBuilder> {
  /// Graduation year
  @BuiltValueField(wireName: r'graduationYear')
  num get graduationYear;

  ConvertToAlumniDto._();

  factory ConvertToAlumniDto([void updates(ConvertToAlumniDtoBuilder b)]) =
      _$ConvertToAlumniDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConvertToAlumniDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConvertToAlumniDto> get serializer =>
      _$ConvertToAlumniDtoSerializer();
}

class _$ConvertToAlumniDtoSerializer
    implements PrimitiveSerializer<ConvertToAlumniDto> {
  @override
  final Iterable<Type> types = const [ConvertToAlumniDto, _$ConvertToAlumniDto];

  @override
  final String wireName = r'ConvertToAlumniDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConvertToAlumniDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'graduationYear';
    yield serializers.serialize(
      object.graduationYear,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ConvertToAlumniDto object, {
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
    required ConvertToAlumniDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'graduationYear':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.graduationYear = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ConvertToAlumniDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConvertToAlumniDtoBuilder();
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
