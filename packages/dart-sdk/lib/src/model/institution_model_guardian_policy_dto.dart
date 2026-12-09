//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_guardian_policy_dto.g.dart';

/// InstitutionModelGuardianPolicyDto
///
/// Properties:
/// * [minorRequiresGuardian] - Whether a minor subject needs an active guardian relationship.
/// * [adultGuardianAccess] - Guardian access to an adult subject: only with that adult’s explicit grant, or never.
@BuiltValue()
abstract class InstitutionModelGuardianPolicyDto
    implements
        Built<
          InstitutionModelGuardianPolicyDto,
          InstitutionModelGuardianPolicyDtoBuilder
        > {
  /// Whether a minor subject needs an active guardian relationship.
  @BuiltValueField(wireName: r'minor_requires_guardian')
  bool? get minorRequiresGuardian;

  /// Guardian access to an adult subject: only with that adult’s explicit grant, or never.
  @BuiltValueField(wireName: r'adult_guardian_access')
  InstitutionModelGuardianPolicyDtoAdultGuardianAccessEnum?
  get adultGuardianAccess;
  // enum adultGuardianAccessEnum {  explicit_grant_only,  none,  };

  InstitutionModelGuardianPolicyDto._();

  factory InstitutionModelGuardianPolicyDto([
    void updates(InstitutionModelGuardianPolicyDtoBuilder b),
  ]) = _$InstitutionModelGuardianPolicyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelGuardianPolicyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelGuardianPolicyDto> get serializer =>
      _$InstitutionModelGuardianPolicyDtoSerializer();
}

class _$InstitutionModelGuardianPolicyDtoSerializer
    implements PrimitiveSerializer<InstitutionModelGuardianPolicyDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelGuardianPolicyDto,
    _$InstitutionModelGuardianPolicyDto,
  ];

  @override
  final String wireName = r'InstitutionModelGuardianPolicyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelGuardianPolicyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.minorRequiresGuardian != null) {
      yield r'minor_requires_guardian';
      yield serializers.serialize(
        object.minorRequiresGuardian,
        specifiedType: const FullType(bool),
      );
    }
    if (object.adultGuardianAccess != null) {
      yield r'adult_guardian_access';
      yield serializers.serialize(
        object.adultGuardianAccess,
        specifiedType: const FullType(
          InstitutionModelGuardianPolicyDtoAdultGuardianAccessEnum,
        ),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionModelGuardianPolicyDto object, {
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
    required InstitutionModelGuardianPolicyDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'minor_requires_guardian':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.minorRequiresGuardian = valueDes;
          break;
        case r'adult_guardian_access':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      InstitutionModelGuardianPolicyDtoAdultGuardianAccessEnum,
                    ),
                  )
                  as InstitutionModelGuardianPolicyDtoAdultGuardianAccessEnum;
          result.adultGuardianAccess = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionModelGuardianPolicyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelGuardianPolicyDtoBuilder();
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

class InstitutionModelGuardianPolicyDtoAdultGuardianAccessEnum
    extends EnumClass {
  /// Guardian access to an adult subject: only with that adult’s explicit grant, or never.
  @BuiltValueEnumConst(wireName: r'explicit_grant_only')
  static const InstitutionModelGuardianPolicyDtoAdultGuardianAccessEnum
  explicitGrantOnly =
      _$institutionModelGuardianPolicyDtoAdultGuardianAccessEnum_explicitGrantOnly;

  /// Guardian access to an adult subject: only with that adult’s explicit grant, or never.
  @BuiltValueEnumConst(wireName: r'none')
  static const InstitutionModelGuardianPolicyDtoAdultGuardianAccessEnum none =
      _$institutionModelGuardianPolicyDtoAdultGuardianAccessEnum_none;

  static Serializer<InstitutionModelGuardianPolicyDtoAdultGuardianAccessEnum>
  get serializer =>
      _$institutionModelGuardianPolicyDtoAdultGuardianAccessEnumSerializer;

  const InstitutionModelGuardianPolicyDtoAdultGuardianAccessEnum._(String name)
    : super(name);

  static BuiltSet<InstitutionModelGuardianPolicyDtoAdultGuardianAccessEnum>
  get values =>
      _$institutionModelGuardianPolicyDtoAdultGuardianAccessEnumValues;
  static InstitutionModelGuardianPolicyDtoAdultGuardianAccessEnum valueOf(
    String name,
  ) => _$institutionModelGuardianPolicyDtoAdultGuardianAccessEnumValueOf(name);
}
