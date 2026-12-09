//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/assigned_student_identity_dto_profiles.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'assigned_student_identity_dto.g.dart';

/// AssignedStudentIdentityDto
///
/// Properties:
/// * [id]
/// * [firstName]
/// * [lastName]
/// * [admissionNumber]
/// * [profiles]
@BuiltValue()
abstract class AssignedStudentIdentityDto
    implements
        Built<AssignedStudentIdentityDto, AssignedStudentIdentityDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'first_name')
  String get firstName;

  @BuiltValueField(wireName: r'last_name')
  String get lastName;

  @BuiltValueField(wireName: r'admission_number')
  String? get admissionNumber;

  @BuiltValueField(wireName: r'profiles')
  AssignedStudentIdentityDtoProfiles? get profiles;

  AssignedStudentIdentityDto._();

  factory AssignedStudentIdentityDto([
    void updates(AssignedStudentIdentityDtoBuilder b),
  ]) = _$AssignedStudentIdentityDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssignedStudentIdentityDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssignedStudentIdentityDto> get serializer =>
      _$AssignedStudentIdentityDtoSerializer();
}

class _$AssignedStudentIdentityDtoSerializer
    implements PrimitiveSerializer<AssignedStudentIdentityDto> {
  @override
  final Iterable<Type> types = const [
    AssignedStudentIdentityDto,
    _$AssignedStudentIdentityDto,
  ];

  @override
  final String wireName = r'AssignedStudentIdentityDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssignedStudentIdentityDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'first_name';
    yield serializers.serialize(
      object.firstName,
      specifiedType: const FullType(String),
    );
    yield r'last_name';
    yield serializers.serialize(
      object.lastName,
      specifiedType: const FullType(String),
    );
    yield r'admission_number';
    yield object.admissionNumber == null
        ? null
        : serializers.serialize(
            object.admissionNumber,
            specifiedType: const FullType.nullable(String),
          );
    yield r'profiles';
    yield object.profiles == null
        ? null
        : serializers.serialize(
            object.profiles,
            specifiedType: const FullType.nullable(
              AssignedStudentIdentityDtoProfiles,
            ),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssignedStudentIdentityDto object, {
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
    required AssignedStudentIdentityDtoBuilder result,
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
        case r'first_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.firstName = valueDes;
          break;
        case r'last_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.lastName = valueDes;
          break;
        case r'admission_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.admissionNumber = valueDes;
          break;
        case r'profiles':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      AssignedStudentIdentityDtoProfiles,
                    ),
                  )
                  as AssignedStudentIdentityDtoProfiles?;
          if (valueDes == null) continue;
          result.profiles.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssignedStudentIdentityDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssignedStudentIdentityDtoBuilder();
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
