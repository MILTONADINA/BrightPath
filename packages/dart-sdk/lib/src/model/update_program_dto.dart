//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_program_dto.g.dart';

/// UpdateProgramDto
///
/// Properties:
/// * [organizationId] - Organization ID
/// * [programCode] - Program code
/// * [programName] - Program name
/// * [programType] - Program type
/// * [faculty] - Faculty
/// * [department] - Department
/// * [durationYears] - Duration in years
/// * [creditHoursRequired] - Total required credit hours
/// * [description] - Program description
/// * [admissionRequirements] - Admission requirements
/// * [isActive] - Whether the program is active
@BuiltValue()
abstract class UpdateProgramDto
    implements Built<UpdateProgramDto, UpdateProgramDtoBuilder> {
  /// Organization ID
  @BuiltValueField(wireName: r'organization_id')
  String? get organizationId;

  /// Program code
  @BuiltValueField(wireName: r'program_code')
  String? get programCode;

  /// Program name
  @BuiltValueField(wireName: r'program_name')
  String? get programName;

  /// Program type
  @BuiltValueField(wireName: r'program_type')
  String? get programType;

  /// Faculty
  @BuiltValueField(wireName: r'faculty')
  String? get faculty;

  /// Department
  @BuiltValueField(wireName: r'department')
  String? get department;

  /// Duration in years
  @BuiltValueField(wireName: r'duration_years')
  num? get durationYears;

  /// Total required credit hours
  @BuiltValueField(wireName: r'credit_hours_required')
  num? get creditHoursRequired;

  /// Program description
  @BuiltValueField(wireName: r'description')
  String? get description;

  /// Admission requirements
  @BuiltValueField(wireName: r'admission_requirements')
  String? get admissionRequirements;

  /// Whether the program is active
  @BuiltValueField(wireName: r'is_active')
  bool? get isActive;

  UpdateProgramDto._();

  factory UpdateProgramDto([void updates(UpdateProgramDtoBuilder b)]) =
      _$UpdateProgramDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateProgramDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateProgramDto> get serializer =>
      _$UpdateProgramDtoSerializer();
}

class _$UpdateProgramDtoSerializer
    implements PrimitiveSerializer<UpdateProgramDto> {
  @override
  final Iterable<Type> types = const [UpdateProgramDto, _$UpdateProgramDto];

  @override
  final String wireName = r'UpdateProgramDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateProgramDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.organizationId != null) {
      yield r'organization_id';
      yield serializers.serialize(
        object.organizationId,
        specifiedType: const FullType(String),
      );
    }
    if (object.programCode != null) {
      yield r'program_code';
      yield serializers.serialize(
        object.programCode,
        specifiedType: const FullType(String),
      );
    }
    if (object.programName != null) {
      yield r'program_name';
      yield serializers.serialize(
        object.programName,
        specifiedType: const FullType(String),
      );
    }
    if (object.programType != null) {
      yield r'program_type';
      yield serializers.serialize(
        object.programType,
        specifiedType: const FullType(String),
      );
    }
    if (object.faculty != null) {
      yield r'faculty';
      yield serializers.serialize(
        object.faculty,
        specifiedType: const FullType(String),
      );
    }
    if (object.department != null) {
      yield r'department';
      yield serializers.serialize(
        object.department,
        specifiedType: const FullType(String),
      );
    }
    if (object.durationYears != null) {
      yield r'duration_years';
      yield serializers.serialize(
        object.durationYears,
        specifiedType: const FullType(num),
      );
    }
    if (object.creditHoursRequired != null) {
      yield r'credit_hours_required';
      yield serializers.serialize(
        object.creditHoursRequired,
        specifiedType: const FullType(num),
      );
    }
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
        specifiedType: const FullType(String),
      );
    }
    if (object.admissionRequirements != null) {
      yield r'admission_requirements';
      yield serializers.serialize(
        object.admissionRequirements,
        specifiedType: const FullType(String),
      );
    }
    if (object.isActive != null) {
      yield r'is_active';
      yield serializers.serialize(
        object.isActive,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateProgramDto object, {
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
    required UpdateProgramDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'program_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.programCode = valueDes;
          break;
        case r'program_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.programName = valueDes;
          break;
        case r'program_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.programType = valueDes;
          break;
        case r'faculty':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.faculty = valueDes;
          break;
        case r'department':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.department = valueDes;
          break;
        case r'duration_years':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.durationYears = valueDes;
          break;
        case r'credit_hours_required':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.creditHoursRequired = valueDes;
          break;
        case r'description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.description = valueDes;
          break;
        case r'admission_requirements':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.admissionRequirements = valueDes;
          break;
        case r'is_active':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isActive = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateProgramDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateProgramDtoBuilder();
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
