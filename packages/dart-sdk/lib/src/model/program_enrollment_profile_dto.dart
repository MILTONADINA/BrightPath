//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'program_enrollment_profile_dto.g.dart';

/// ProgramEnrollmentProfileDto
///
/// Properties:
/// * [fullName]
@BuiltValue()
abstract class ProgramEnrollmentProfileDto
    implements
        Built<ProgramEnrollmentProfileDto, ProgramEnrollmentProfileDtoBuilder> {
  @BuiltValueField(wireName: r'full_name')
  String? get fullName;

  ProgramEnrollmentProfileDto._();

  factory ProgramEnrollmentProfileDto([
    void updates(ProgramEnrollmentProfileDtoBuilder b),
  ]) = _$ProgramEnrollmentProfileDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProgramEnrollmentProfileDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProgramEnrollmentProfileDto> get serializer =>
      _$ProgramEnrollmentProfileDtoSerializer();
}

class _$ProgramEnrollmentProfileDtoSerializer
    implements PrimitiveSerializer<ProgramEnrollmentProfileDto> {
  @override
  final Iterable<Type> types = const [
    ProgramEnrollmentProfileDto,
    _$ProgramEnrollmentProfileDto,
  ];

  @override
  final String wireName = r'ProgramEnrollmentProfileDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProgramEnrollmentProfileDto object, {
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
    ProgramEnrollmentProfileDto object, {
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
    required ProgramEnrollmentProfileDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'full_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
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
  ProgramEnrollmentProfileDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProgramEnrollmentProfileDtoBuilder();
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
