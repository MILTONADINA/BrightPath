//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'program_name_dto.g.dart';

/// ProgramNameDto
///
/// Properties:
/// * [programName]
@BuiltValue()
abstract class ProgramNameDto
    implements Built<ProgramNameDto, ProgramNameDtoBuilder> {
  @BuiltValueField(wireName: r'program_name')
  String get programName;

  ProgramNameDto._();

  factory ProgramNameDto([void updates(ProgramNameDtoBuilder b)]) =
      _$ProgramNameDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProgramNameDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProgramNameDto> get serializer =>
      _$ProgramNameDtoSerializer();
}

class _$ProgramNameDtoSerializer
    implements PrimitiveSerializer<ProgramNameDto> {
  @override
  final Iterable<Type> types = const [ProgramNameDto, _$ProgramNameDto];

  @override
  final String wireName = r'ProgramNameDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProgramNameDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'program_name';
    yield serializers.serialize(
      object.programName,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ProgramNameDto object, {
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
    required ProgramNameDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'program_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.programName = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ProgramNameDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProgramNameDtoBuilder();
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
