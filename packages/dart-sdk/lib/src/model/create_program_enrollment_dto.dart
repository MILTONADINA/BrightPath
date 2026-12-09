//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_program_enrollment_dto.g.dart';

/// CreateProgramEnrollmentDto
///
/// Properties:
/// * [studentId] - Student being enrolled
/// * [programId] - Degree program
/// * [admissionYear] - Year of admission
/// * [expectedCompletionYear] - Expected completion year
/// * [registrationNumber] - Program registration number
/// * [currentYearLevel] - Current year of study
/// * [currentSemester] - Current semester
/// * [status] - Enrollment status
@BuiltValue()
abstract class CreateProgramEnrollmentDto
    implements
        Built<CreateProgramEnrollmentDto, CreateProgramEnrollmentDtoBuilder> {
  /// Student being enrolled
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  /// Degree program
  @BuiltValueField(wireName: r'program_id')
  String get programId;

  /// Year of admission
  @BuiltValueField(wireName: r'admission_year')
  num get admissionYear;

  /// Expected completion year
  @BuiltValueField(wireName: r'expected_completion_year')
  num get expectedCompletionYear;

  /// Program registration number
  @BuiltValueField(wireName: r'registration_number')
  String get registrationNumber;

  /// Current year of study
  @BuiltValueField(wireName: r'current_year_level')
  num? get currentYearLevel;

  /// Current semester
  @BuiltValueField(wireName: r'current_semester')
  num? get currentSemester;

  /// Enrollment status
  @BuiltValueField(wireName: r'status')
  CreateProgramEnrollmentDtoStatusEnum? get status;
  // enum statusEnum {  active,  on_leave,  suspended,  graduated,  withdrawn,  deferred,  };

  CreateProgramEnrollmentDto._();

  factory CreateProgramEnrollmentDto([
    void updates(CreateProgramEnrollmentDtoBuilder b),
  ]) = _$CreateProgramEnrollmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateProgramEnrollmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateProgramEnrollmentDto> get serializer =>
      _$CreateProgramEnrollmentDtoSerializer();
}

class _$CreateProgramEnrollmentDtoSerializer
    implements PrimitiveSerializer<CreateProgramEnrollmentDto> {
  @override
  final Iterable<Type> types = const [
    CreateProgramEnrollmentDto,
    _$CreateProgramEnrollmentDto,
  ];

  @override
  final String wireName = r'CreateProgramEnrollmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateProgramEnrollmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'program_id';
    yield serializers.serialize(
      object.programId,
      specifiedType: const FullType(String),
    );
    yield r'admission_year';
    yield serializers.serialize(
      object.admissionYear,
      specifiedType: const FullType(num),
    );
    yield r'expected_completion_year';
    yield serializers.serialize(
      object.expectedCompletionYear,
      specifiedType: const FullType(num),
    );
    yield r'registration_number';
    yield serializers.serialize(
      object.registrationNumber,
      specifiedType: const FullType(String),
    );
    if (object.currentYearLevel != null) {
      yield r'current_year_level';
      yield serializers.serialize(
        object.currentYearLevel,
        specifiedType: const FullType(num),
      );
    }
    if (object.currentSemester != null) {
      yield r'current_semester';
      yield serializers.serialize(
        object.currentSemester,
        specifiedType: const FullType(num),
      );
    }
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(CreateProgramEnrollmentDtoStatusEnum),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateProgramEnrollmentDto object, {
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
    required CreateProgramEnrollmentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'program_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.programId = valueDes;
          break;
        case r'admission_year':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.admissionYear = valueDes;
          break;
        case r'expected_completion_year':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expectedCompletionYear = valueDes;
          break;
        case r'registration_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.registrationNumber = valueDes;
          break;
        case r'current_year_level':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.currentYearLevel = valueDes;
          break;
        case r'current_semester':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.currentSemester = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateProgramEnrollmentDtoStatusEnum,
                    ),
                  )
                  as CreateProgramEnrollmentDtoStatusEnum;
          result.status = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateProgramEnrollmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateProgramEnrollmentDtoBuilder();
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

class CreateProgramEnrollmentDtoStatusEnum extends EnumClass {
  /// Enrollment status
  @BuiltValueEnumConst(wireName: r'active')
  static const CreateProgramEnrollmentDtoStatusEnum active =
      _$createProgramEnrollmentDtoStatusEnum_active;

  /// Enrollment status
  @BuiltValueEnumConst(wireName: r'on_leave')
  static const CreateProgramEnrollmentDtoStatusEnum onLeave =
      _$createProgramEnrollmentDtoStatusEnum_onLeave;

  /// Enrollment status
  @BuiltValueEnumConst(wireName: r'suspended')
  static const CreateProgramEnrollmentDtoStatusEnum suspended =
      _$createProgramEnrollmentDtoStatusEnum_suspended;

  /// Enrollment status
  @BuiltValueEnumConst(wireName: r'graduated')
  static const CreateProgramEnrollmentDtoStatusEnum graduated =
      _$createProgramEnrollmentDtoStatusEnum_graduated;

  /// Enrollment status
  @BuiltValueEnumConst(wireName: r'withdrawn')
  static const CreateProgramEnrollmentDtoStatusEnum withdrawn =
      _$createProgramEnrollmentDtoStatusEnum_withdrawn;

  /// Enrollment status
  @BuiltValueEnumConst(wireName: r'deferred')
  static const CreateProgramEnrollmentDtoStatusEnum deferred_ =
      _$createProgramEnrollmentDtoStatusEnum_deferred_;

  static Serializer<CreateProgramEnrollmentDtoStatusEnum> get serializer =>
      _$createProgramEnrollmentDtoStatusEnumSerializer;

  const CreateProgramEnrollmentDtoStatusEnum._(String name) : super(name);

  static BuiltSet<CreateProgramEnrollmentDtoStatusEnum> get values =>
      _$createProgramEnrollmentDtoStatusEnumValues;
  static CreateProgramEnrollmentDtoStatusEnum valueOf(String name) =>
      _$createProgramEnrollmentDtoStatusEnumValueOf(name);
}
