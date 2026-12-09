//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/student_list_guardian_ref_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'student_list_guardian_link_dto.g.dart';

/// StudentListGuardianLinkDto
///
/// Properties:
/// * [id]
/// * [guardians]
@BuiltValue()
abstract class StudentListGuardianLinkDto
    implements
        Built<StudentListGuardianLinkDto, StudentListGuardianLinkDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'guardians')
  StudentListGuardianRefDto get guardians;

  StudentListGuardianLinkDto._();

  factory StudentListGuardianLinkDto([
    void updates(StudentListGuardianLinkDtoBuilder b),
  ]) = _$StudentListGuardianLinkDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StudentListGuardianLinkDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StudentListGuardianLinkDto> get serializer =>
      _$StudentListGuardianLinkDtoSerializer();
}

class _$StudentListGuardianLinkDtoSerializer
    implements PrimitiveSerializer<StudentListGuardianLinkDto> {
  @override
  final Iterable<Type> types = const [
    StudentListGuardianLinkDto,
    _$StudentListGuardianLinkDto,
  ];

  @override
  final String wireName = r'StudentListGuardianLinkDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StudentListGuardianLinkDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'guardians';
    yield serializers.serialize(
      object.guardians,
      specifiedType: const FullType(StudentListGuardianRefDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StudentListGuardianLinkDto object, {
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
    required StudentListGuardianLinkDtoBuilder result,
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
        case r'guardians':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(StudentListGuardianRefDto),
                  )
                  as StudentListGuardianRefDto;
          result.guardians.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StudentListGuardianLinkDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StudentListGuardianLinkDtoBuilder();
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
