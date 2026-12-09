//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/student_detail_guardian_ref_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'student_detail_guardian_link_dto.g.dart';

/// StudentDetailGuardianLinkDto
///
/// Properties:
/// * [id]
/// * [relationship]
/// * [isPrimaryContact]
/// * [guardians]
@BuiltValue()
abstract class StudentDetailGuardianLinkDto
    implements
        Built<
          StudentDetailGuardianLinkDto,
          StudentDetailGuardianLinkDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'relationship')
  String get relationship;

  @BuiltValueField(wireName: r'is_primary_contact')
  bool get isPrimaryContact;

  @BuiltValueField(wireName: r'guardians')
  StudentDetailGuardianRefDto get guardians;

  StudentDetailGuardianLinkDto._();

  factory StudentDetailGuardianLinkDto([
    void updates(StudentDetailGuardianLinkDtoBuilder b),
  ]) = _$StudentDetailGuardianLinkDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StudentDetailGuardianLinkDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StudentDetailGuardianLinkDto> get serializer =>
      _$StudentDetailGuardianLinkDtoSerializer();
}

class _$StudentDetailGuardianLinkDtoSerializer
    implements PrimitiveSerializer<StudentDetailGuardianLinkDto> {
  @override
  final Iterable<Type> types = const [
    StudentDetailGuardianLinkDto,
    _$StudentDetailGuardianLinkDto,
  ];

  @override
  final String wireName = r'StudentDetailGuardianLinkDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StudentDetailGuardianLinkDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'relationship';
    yield serializers.serialize(
      object.relationship,
      specifiedType: const FullType(String),
    );
    yield r'is_primary_contact';
    yield serializers.serialize(
      object.isPrimaryContact,
      specifiedType: const FullType(bool),
    );
    yield r'guardians';
    yield serializers.serialize(
      object.guardians,
      specifiedType: const FullType(StudentDetailGuardianRefDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StudentDetailGuardianLinkDto object, {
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
    required StudentDetailGuardianLinkDtoBuilder result,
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
        case r'relationship':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.relationship = valueDes;
          break;
        case r'is_primary_contact':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isPrimaryContact = valueDes;
          break;
        case r'guardians':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(StudentDetailGuardianRefDto),
                  )
                  as StudentDetailGuardianRefDto;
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
  StudentDetailGuardianLinkDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StudentDetailGuardianLinkDtoBuilder();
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
