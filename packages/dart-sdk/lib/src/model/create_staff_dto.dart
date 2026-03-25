//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_staff_dto.g.dart';

/// CreateStaffDto
///
/// Properties:
/// * [fullName] - Full name of the staff member
/// * [email] - Email address
/// * [phone] - Phone number
/// * [staffNumber] - Staff number / employee ID
/// * [departmentId] - UUID of the department
/// * [hireDate] - Date of hire (ISO 8601)
/// * [designation] - Job designation / title
/// * [employeeType] - Type of employment
/// * [dateOfBirth] - Date of birth (ISO 8601)
/// * [gender] - Gender
@BuiltValue()
abstract class CreateStaffDto implements Built<CreateStaffDto, CreateStaffDtoBuilder> {
  /// Full name of the staff member
  @BuiltValueField(wireName: r'fullName')
  String get fullName;

  /// Email address
  @BuiltValueField(wireName: r'email')
  String get email;

  /// Phone number
  @BuiltValueField(wireName: r'phone')
  String get phone;

  /// Staff number / employee ID
  @BuiltValueField(wireName: r'staffNumber')
  String? get staffNumber;

  /// UUID of the department
  @BuiltValueField(wireName: r'departmentId')
  String? get departmentId;

  /// Date of hire (ISO 8601)
  @BuiltValueField(wireName: r'hireDate')
  String get hireDate;

  /// Job designation / title
  @BuiltValueField(wireName: r'designation')
  String? get designation;

  /// Type of employment
  @BuiltValueField(wireName: r'employeeType')
  String? get employeeType;

  /// Date of birth (ISO 8601)
  @BuiltValueField(wireName: r'dateOfBirth')
  String? get dateOfBirth;

  /// Gender
  @BuiltValueField(wireName: r'gender')
  String? get gender;

  CreateStaffDto._();

  factory CreateStaffDto([void updates(CreateStaffDtoBuilder b)]) = _$CreateStaffDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateStaffDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateStaffDto> get serializer => _$CreateStaffDtoSerializer();
}

class _$CreateStaffDtoSerializer implements PrimitiveSerializer<CreateStaffDto> {
  @override
  final Iterable<Type> types = const [CreateStaffDto, _$CreateStaffDto];

  @override
  final String wireName = r'CreateStaffDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateStaffDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'fullName';
    yield serializers.serialize(
      object.fullName,
      specifiedType: const FullType(String),
    );
    yield r'email';
    yield serializers.serialize(
      object.email,
      specifiedType: const FullType(String),
    );
    yield r'phone';
    yield serializers.serialize(
      object.phone,
      specifiedType: const FullType(String),
    );
    if (object.staffNumber != null) {
      yield r'staffNumber';
      yield serializers.serialize(
        object.staffNumber,
        specifiedType: const FullType(String),
      );
    }
    if (object.departmentId != null) {
      yield r'departmentId';
      yield serializers.serialize(
        object.departmentId,
        specifiedType: const FullType(String),
      );
    }
    yield r'hireDate';
    yield serializers.serialize(
      object.hireDate,
      specifiedType: const FullType(String),
    );
    if (object.designation != null) {
      yield r'designation';
      yield serializers.serialize(
        object.designation,
        specifiedType: const FullType(String),
      );
    }
    if (object.employeeType != null) {
      yield r'employeeType';
      yield serializers.serialize(
        object.employeeType,
        specifiedType: const FullType(String),
      );
    }
    if (object.dateOfBirth != null) {
      yield r'dateOfBirth';
      yield serializers.serialize(
        object.dateOfBirth,
        specifiedType: const FullType(String),
      );
    }
    if (object.gender != null) {
      yield r'gender';
      yield serializers.serialize(
        object.gender,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateStaffDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object, specifiedType: specifiedType).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required CreateStaffDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'fullName':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.fullName = valueDes;
          break;
        case r'email':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.email = valueDes;
          break;
        case r'phone':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.phone = valueDes;
          break;
        case r'staffNumber':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.staffNumber = valueDes;
          break;
        case r'departmentId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.departmentId = valueDes;
          break;
        case r'hireDate':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.hireDate = valueDes;
          break;
        case r'designation':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.designation = valueDes;
          break;
        case r'employeeType':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.employeeType = valueDes;
          break;
        case r'dateOfBirth':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.dateOfBirth = valueDes;
          break;
        case r'gender':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.gender = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateStaffDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateStaffDtoBuilder();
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

