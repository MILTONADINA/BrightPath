//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_relationships_duplicate_signal_dto.g.dart';

/// EmploymentRelationshipsDuplicateSignalDto
///
/// Properties:
/// * [leftStaffId] - Opaque staff directory id (lower of the pair)
/// * [rightStaffId] - Opaque staff directory id (higher of the pair)
/// * [matchingClasses]
/// * [leftName]
/// * [rightName]
@BuiltValue()
abstract class EmploymentRelationshipsDuplicateSignalDto
    implements
        Built<EmploymentRelationshipsDuplicateSignalDto,
            EmploymentRelationshipsDuplicateSignalDtoBuilder> {
  /// Opaque staff directory id (lower of the pair)
  @BuiltValueField(wireName: r'left_staff_id')
  String get leftStaffId;

  /// Opaque staff directory id (higher of the pair)
  @BuiltValueField(wireName: r'right_staff_id')
  String get rightStaffId;

  @BuiltValueField(wireName: r'matching_classes')
  BuiltList<EmploymentRelationshipsDuplicateSignalDtoMatchingClassesEnum>
      get matchingClasses;
  // enum matchingClassesEnum {  email,  name,  phone,  national_id,  };

  @BuiltValueField(wireName: r'left_name')
  String get leftName;

  @BuiltValueField(wireName: r'right_name')
  String get rightName;

  EmploymentRelationshipsDuplicateSignalDto._();

  factory EmploymentRelationshipsDuplicateSignalDto(
          [void updates(EmploymentRelationshipsDuplicateSignalDtoBuilder b)]) =
      _$EmploymentRelationshipsDuplicateSignalDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentRelationshipsDuplicateSignalDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentRelationshipsDuplicateSignalDto> get serializer =>
      _$EmploymentRelationshipsDuplicateSignalDtoSerializer();
}

class _$EmploymentRelationshipsDuplicateSignalDtoSerializer
    implements PrimitiveSerializer<EmploymentRelationshipsDuplicateSignalDto> {
  @override
  final Iterable<Type> types = const [
    EmploymentRelationshipsDuplicateSignalDto,
    _$EmploymentRelationshipsDuplicateSignalDto
  ];

  @override
  final String wireName = r'EmploymentRelationshipsDuplicateSignalDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentRelationshipsDuplicateSignalDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'left_staff_id';
    yield serializers.serialize(
      object.leftStaffId,
      specifiedType: const FullType(String),
    );
    yield r'right_staff_id';
    yield serializers.serialize(
      object.rightStaffId,
      specifiedType: const FullType(String),
    );
    yield r'matching_classes';
    yield serializers.serialize(
      object.matchingClasses,
      specifiedType: const FullType(BuiltList, [
        FullType(EmploymentRelationshipsDuplicateSignalDtoMatchingClassesEnum)
      ]),
    );
    yield r'left_name';
    yield serializers.serialize(
      object.leftName,
      specifiedType: const FullType(String),
    );
    yield r'right_name';
    yield serializers.serialize(
      object.rightName,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentRelationshipsDuplicateSignalDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required EmploymentRelationshipsDuplicateSignalDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'left_staff_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.leftStaffId = valueDes;
          break;
        case r'right_staff_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.rightStaffId = valueDes;
          break;
        case r'matching_classes':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [
              FullType(
                  EmploymentRelationshipsDuplicateSignalDtoMatchingClassesEnum)
            ]),
          ) as BuiltList<
              EmploymentRelationshipsDuplicateSignalDtoMatchingClassesEnum>;
          result.matchingClasses.replace(valueDes);
          break;
        case r'left_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.leftName = valueDes;
          break;
        case r'right_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.rightName = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentRelationshipsDuplicateSignalDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentRelationshipsDuplicateSignalDtoBuilder();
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

class EmploymentRelationshipsDuplicateSignalDtoMatchingClassesEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'email')
  static const EmploymentRelationshipsDuplicateSignalDtoMatchingClassesEnum
      email =
      _$employmentRelationshipsDuplicateSignalDtoMatchingClassesEnum_email;
  @BuiltValueEnumConst(wireName: r'name')
  static const EmploymentRelationshipsDuplicateSignalDtoMatchingClassesEnum
      personName =
      _$employmentRelationshipsDuplicateSignalDtoMatchingClassesEnum_personName;
  @BuiltValueEnumConst(wireName: r'phone')
  static const EmploymentRelationshipsDuplicateSignalDtoMatchingClassesEnum
      phone =
      _$employmentRelationshipsDuplicateSignalDtoMatchingClassesEnum_phone;
  @BuiltValueEnumConst(wireName: r'national_id')
  static const EmploymentRelationshipsDuplicateSignalDtoMatchingClassesEnum
      nationalId =
      _$employmentRelationshipsDuplicateSignalDtoMatchingClassesEnum_nationalId;

  static Serializer<
          EmploymentRelationshipsDuplicateSignalDtoMatchingClassesEnum>
      get serializer =>
          _$employmentRelationshipsDuplicateSignalDtoMatchingClassesEnumSerializer;

  const EmploymentRelationshipsDuplicateSignalDtoMatchingClassesEnum._(
      String name)
      : super(name);

  static BuiltSet<EmploymentRelationshipsDuplicateSignalDtoMatchingClassesEnum>
      get values =>
          _$employmentRelationshipsDuplicateSignalDtoMatchingClassesEnumValues;
  static EmploymentRelationshipsDuplicateSignalDtoMatchingClassesEnum valueOf(
          String name) =>
      _$employmentRelationshipsDuplicateSignalDtoMatchingClassesEnumValueOf(
          name);
}
