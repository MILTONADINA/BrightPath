//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'program_enrollment_program_dto.g.dart';

/// ProgramEnrollmentProgramDto
///
/// Properties:
/// * [programName]
@BuiltValue()
abstract class ProgramEnrollmentProgramDto
    implements
        Built<ProgramEnrollmentProgramDto, ProgramEnrollmentProgramDtoBuilder> {
  @BuiltValueField(wireName: r'program_name')
  String get programName;

  ProgramEnrollmentProgramDto._();

  factory ProgramEnrollmentProgramDto([
    void updates(ProgramEnrollmentProgramDtoBuilder b),
  ]) = _$ProgramEnrollmentProgramDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProgramEnrollmentProgramDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProgramEnrollmentProgramDto> get serializer =>
      _$ProgramEnrollmentProgramDtoSerializer();
}

class _$ProgramEnrollmentProgramDtoSerializer
    implements PrimitiveSerializer<ProgramEnrollmentProgramDto> {
  @override
  final Iterable<Type> types = const [
    ProgramEnrollmentProgramDto,
    _$ProgramEnrollmentProgramDto,
  ];

  @override
  final String wireName = r'ProgramEnrollmentProgramDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProgramEnrollmentProgramDto object, {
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
    ProgramEnrollmentProgramDto object, {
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
    required ProgramEnrollmentProgramDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'program_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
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
  ProgramEnrollmentProgramDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProgramEnrollmentProgramDtoBuilder();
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
