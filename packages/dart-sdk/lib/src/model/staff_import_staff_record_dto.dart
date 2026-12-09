//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'staff_import_staff_record_dto.g.dart';

/// StaffImportStaffRecordDto
///
/// Properties:
/// * [profileId] - Server-provisioned profile/user id from the profile step
/// * [employeeNumber] - Employee/staff number
/// * [department] - Free-text department name
/// * [specialization] - Specialization / subject area
/// * [qualification] - Highest qualification
/// * [hireDate] - Date of hire (ISO date)
@BuiltValue()
abstract class StaffImportStaffRecordDto
    implements
        Built<StaffImportStaffRecordDto, StaffImportStaffRecordDtoBuilder> {
  /// Server-provisioned profile/user id from the profile step
  @BuiltValueField(wireName: r'profileId')
  String get profileId;

  /// Employee/staff number
  @BuiltValueField(wireName: r'employeeNumber')
  String? get employeeNumber;

  /// Free-text department name
  @BuiltValueField(wireName: r'department')
  String? get department;

  /// Specialization / subject area
  @BuiltValueField(wireName: r'specialization')
  String? get specialization;

  /// Highest qualification
  @BuiltValueField(wireName: r'qualification')
  String? get qualification;

  /// Date of hire (ISO date)
  @BuiltValueField(wireName: r'hireDate')
  String? get hireDate;

  StaffImportStaffRecordDto._();

  factory StaffImportStaffRecordDto([
    void updates(StaffImportStaffRecordDtoBuilder b),
  ]) = _$StaffImportStaffRecordDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StaffImportStaffRecordDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StaffImportStaffRecordDto> get serializer =>
      _$StaffImportStaffRecordDtoSerializer();
}

class _$StaffImportStaffRecordDtoSerializer
    implements PrimitiveSerializer<StaffImportStaffRecordDto> {
  @override
  final Iterable<Type> types = const [
    StaffImportStaffRecordDto,
    _$StaffImportStaffRecordDto,
  ];

  @override
  final String wireName = r'StaffImportStaffRecordDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StaffImportStaffRecordDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'profileId';
    yield serializers.serialize(
      object.profileId,
      specifiedType: const FullType(String),
    );
    if (object.employeeNumber != null) {
      yield r'employeeNumber';
      yield serializers.serialize(
        object.employeeNumber,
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
    if (object.specialization != null) {
      yield r'specialization';
      yield serializers.serialize(
        object.specialization,
        specifiedType: const FullType(String),
      );
    }
    if (object.qualification != null) {
      yield r'qualification';
      yield serializers.serialize(
        object.qualification,
        specifiedType: const FullType(String),
      );
    }
    if (object.hireDate != null) {
      yield r'hireDate';
      yield serializers.serialize(
        object.hireDate,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    StaffImportStaffRecordDto object, {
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
    required StaffImportStaffRecordDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'profileId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.profileId = valueDes;
          break;
        case r'employeeNumber':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.employeeNumber = valueDes;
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
        case r'specialization':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.specialization = valueDes;
          break;
        case r'qualification':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.qualification = valueDes;
          break;
        case r'hireDate':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.hireDate = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StaffImportStaffRecordDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StaffImportStaffRecordDtoBuilder();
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
