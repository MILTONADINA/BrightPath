//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'signup_bff_school_dto.g.dart';

/// SignupBffSchoolDto
///
/// Properties:
/// * [name]
/// * [countryCode]
/// * [institutionType]
/// * [topology]
/// * [expectedStudentCount]
/// * [password]
@BuiltValue()
abstract class SignupBffSchoolDto
    implements Built<SignupBffSchoolDto, SignupBffSchoolDtoBuilder> {
  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'country_code')
  String get countryCode;

  @BuiltValueField(wireName: r'institution_type')
  SignupBffSchoolDtoInstitutionTypeEnum get institutionType;
  // enum institutionTypeEnum {  PRE_PRIMARY,  PRIMARY,  SECONDARY,  COLLEGE,  POLYTECHNIC,  TVET,  UNIVERSITY,  };

  @BuiltValueField(wireName: r'topology')
  SignupBffSchoolDtoTopologyEnum get topology;
  // enum topologyEnum {  standalone,  group,  };

  @BuiltValueField(wireName: r'expected_student_count')
  num get expectedStudentCount;

  @BuiltValueField(wireName: r'password')
  String get password;

  SignupBffSchoolDto._();

  factory SignupBffSchoolDto([void updates(SignupBffSchoolDtoBuilder b)]) =
      _$SignupBffSchoolDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SignupBffSchoolDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SignupBffSchoolDto> get serializer =>
      _$SignupBffSchoolDtoSerializer();
}

class _$SignupBffSchoolDtoSerializer
    implements PrimitiveSerializer<SignupBffSchoolDto> {
  @override
  final Iterable<Type> types = const [SignupBffSchoolDto, _$SignupBffSchoolDto];

  @override
  final String wireName = r'SignupBffSchoolDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SignupBffSchoolDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'country_code';
    yield serializers.serialize(
      object.countryCode,
      specifiedType: const FullType(String),
    );
    yield r'institution_type';
    yield serializers.serialize(
      object.institutionType,
      specifiedType: const FullType(SignupBffSchoolDtoInstitutionTypeEnum),
    );
    yield r'topology';
    yield serializers.serialize(
      object.topology,
      specifiedType: const FullType(SignupBffSchoolDtoTopologyEnum),
    );
    yield r'expected_student_count';
    yield serializers.serialize(
      object.expectedStudentCount,
      specifiedType: const FullType(num),
    );
    yield r'password';
    yield serializers.serialize(
      object.password,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SignupBffSchoolDto object, {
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
    required SignupBffSchoolDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.name = valueDes;
          break;
        case r'country_code':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.countryCode = valueDes;
          break;
        case r'institution_type':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(SignupBffSchoolDtoInstitutionTypeEnum),
          ) as SignupBffSchoolDtoInstitutionTypeEnum;
          result.institutionType = valueDes;
          break;
        case r'topology':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(SignupBffSchoolDtoTopologyEnum),
          ) as SignupBffSchoolDtoTopologyEnum;
          result.topology = valueDes;
          break;
        case r'expected_student_count':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.expectedStudentCount = valueDes;
          break;
        case r'password':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.password = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SignupBffSchoolDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SignupBffSchoolDtoBuilder();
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

class SignupBffSchoolDtoInstitutionTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PRE_PRIMARY')
  static const SignupBffSchoolDtoInstitutionTypeEnum PRE_PRIMARY =
      _$signupBffSchoolDtoInstitutionTypeEnum_PRE_PRIMARY;
  @BuiltValueEnumConst(wireName: r'PRIMARY')
  static const SignupBffSchoolDtoInstitutionTypeEnum PRIMARY =
      _$signupBffSchoolDtoInstitutionTypeEnum_PRIMARY;
  @BuiltValueEnumConst(wireName: r'SECONDARY')
  static const SignupBffSchoolDtoInstitutionTypeEnum SECONDARY =
      _$signupBffSchoolDtoInstitutionTypeEnum_SECONDARY;
  @BuiltValueEnumConst(wireName: r'COLLEGE')
  static const SignupBffSchoolDtoInstitutionTypeEnum COLLEGE =
      _$signupBffSchoolDtoInstitutionTypeEnum_COLLEGE;
  @BuiltValueEnumConst(wireName: r'POLYTECHNIC')
  static const SignupBffSchoolDtoInstitutionTypeEnum POLYTECHNIC =
      _$signupBffSchoolDtoInstitutionTypeEnum_POLYTECHNIC;
  @BuiltValueEnumConst(wireName: r'TVET')
  static const SignupBffSchoolDtoInstitutionTypeEnum TVET =
      _$signupBffSchoolDtoInstitutionTypeEnum_TVET;
  @BuiltValueEnumConst(wireName: r'UNIVERSITY')
  static const SignupBffSchoolDtoInstitutionTypeEnum UNIVERSITY =
      _$signupBffSchoolDtoInstitutionTypeEnum_UNIVERSITY;

  static Serializer<SignupBffSchoolDtoInstitutionTypeEnum> get serializer =>
      _$signupBffSchoolDtoInstitutionTypeEnumSerializer;

  const SignupBffSchoolDtoInstitutionTypeEnum._(String name) : super(name);

  static BuiltSet<SignupBffSchoolDtoInstitutionTypeEnum> get values =>
      _$signupBffSchoolDtoInstitutionTypeEnumValues;
  static SignupBffSchoolDtoInstitutionTypeEnum valueOf(String name) =>
      _$signupBffSchoolDtoInstitutionTypeEnumValueOf(name);
}

class SignupBffSchoolDtoTopologyEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'standalone')
  static const SignupBffSchoolDtoTopologyEnum standalone =
      _$signupBffSchoolDtoTopologyEnum_standalone;
  @BuiltValueEnumConst(wireName: r'group')
  static const SignupBffSchoolDtoTopologyEnum group =
      _$signupBffSchoolDtoTopologyEnum_group;

  static Serializer<SignupBffSchoolDtoTopologyEnum> get serializer =>
      _$signupBffSchoolDtoTopologyEnumSerializer;

  const SignupBffSchoolDtoTopologyEnum._(String name) : super(name);

  static BuiltSet<SignupBffSchoolDtoTopologyEnum> get values =>
      _$signupBffSchoolDtoTopologyEnumValues;
  static SignupBffSchoolDtoTopologyEnum valueOf(String name) =>
      _$signupBffSchoolDtoTopologyEnumValueOf(name);
}
