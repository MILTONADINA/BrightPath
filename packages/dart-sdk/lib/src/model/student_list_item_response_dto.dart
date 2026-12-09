//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/student_list_enrollment_ref_dto.dart';
import 'package:brightpath_api/src/model/student_list_guardian_link_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'student_list_item_response_dto.g.dart';

/// StudentListItemResponseDto
///
/// Properties:
/// * [id]
/// * [admissionNumber]
/// * [firstName]
/// * [lastName]
/// * [currentStatus] - Absent from the WARDEN identity-only projection
/// * [studentEnrollments] - Absent from the WARDEN identity-only projection
/// * [studentGuardians] - Absent from the WARDEN identity-only projection
@BuiltValue()
abstract class StudentListItemResponseDto
    implements
        Built<StudentListItemResponseDto, StudentListItemResponseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'admission_number')
  String get admissionNumber;

  @BuiltValueField(wireName: r'first_name')
  String get firstName;

  @BuiltValueField(wireName: r'last_name')
  String get lastName;

  /// Absent from the WARDEN identity-only projection
  @BuiltValueField(wireName: r'current_status')
  String? get currentStatus;

  /// Absent from the WARDEN identity-only projection
  @BuiltValueField(wireName: r'student_enrollments')
  BuiltList<StudentListEnrollmentRefDto>? get studentEnrollments;

  /// Absent from the WARDEN identity-only projection
  @BuiltValueField(wireName: r'student_guardians')
  BuiltList<StudentListGuardianLinkDto>? get studentGuardians;

  StudentListItemResponseDto._();

  factory StudentListItemResponseDto([
    void updates(StudentListItemResponseDtoBuilder b),
  ]) = _$StudentListItemResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StudentListItemResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StudentListItemResponseDto> get serializer =>
      _$StudentListItemResponseDtoSerializer();
}

class _$StudentListItemResponseDtoSerializer
    implements PrimitiveSerializer<StudentListItemResponseDto> {
  @override
  final Iterable<Type> types = const [
    StudentListItemResponseDto,
    _$StudentListItemResponseDto,
  ];

  @override
  final String wireName = r'StudentListItemResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StudentListItemResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'admission_number';
    yield serializers.serialize(
      object.admissionNumber,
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
    if (object.currentStatus != null) {
      yield r'current_status';
      yield serializers.serialize(
        object.currentStatus,
        specifiedType: const FullType(String),
      );
    }
    if (object.studentEnrollments != null) {
      yield r'student_enrollments';
      yield serializers.serialize(
        object.studentEnrollments,
        specifiedType: const FullType(BuiltList, [
          FullType(StudentListEnrollmentRefDto),
        ]),
      );
    }
    if (object.studentGuardians != null) {
      yield r'student_guardians';
      yield serializers.serialize(
        object.studentGuardians,
        specifiedType: const FullType(BuiltList, [
          FullType(StudentListGuardianLinkDto),
        ]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    StudentListItemResponseDto object, {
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
    required StudentListItemResponseDtoBuilder result,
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
        case r'admission_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.admissionNumber = valueDes;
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
        case r'current_status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currentStatus = valueDes;
          break;
        case r'student_enrollments':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(StudentListEnrollmentRefDto),
                    ]),
                  )
                  as BuiltList<StudentListEnrollmentRefDto>;
          result.studentEnrollments.replace(valueDes);
          break;
        case r'student_guardians':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(StudentListGuardianLinkDto),
                    ]),
                  )
                  as BuiltList<StudentListGuardianLinkDto>;
          result.studentGuardians.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StudentListItemResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StudentListItemResponseDtoBuilder();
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
