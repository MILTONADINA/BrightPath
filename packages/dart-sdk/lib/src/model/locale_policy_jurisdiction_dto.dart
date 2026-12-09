//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'locale_policy_jurisdiction_dto.g.dart';

/// LocalePolicyJurisdictionDto
///
/// Properties:
/// * [status]
/// * [countryCode] - ISO 3166-1 alpha-2, server-derived
/// * [matrixVersion] - Counsel-approved legal and data-class matrix version
/// * [rightsDeadlinePolicyRef]
/// * [retentionPolicyRef]
@BuiltValue()
abstract class LocalePolicyJurisdictionDto
    implements
        Built<LocalePolicyJurisdictionDto, LocalePolicyJurisdictionDtoBuilder> {
  @BuiltValueField(wireName: r'status')
  LocalePolicyJurisdictionDtoStatusEnum get status;
  // enum statusEnum {  configured,  not_configured,  };

  /// ISO 3166-1 alpha-2, server-derived
  @BuiltValueField(wireName: r'country_code')
  String? get countryCode;

  /// Counsel-approved legal and data-class matrix version
  @BuiltValueField(wireName: r'matrix_version')
  String? get matrixVersion;

  @BuiltValueField(wireName: r'rights_deadline_policy_ref')
  String? get rightsDeadlinePolicyRef;

  @BuiltValueField(wireName: r'retention_policy_ref')
  String? get retentionPolicyRef;

  LocalePolicyJurisdictionDto._();

  factory LocalePolicyJurisdictionDto([
    void updates(LocalePolicyJurisdictionDtoBuilder b),
  ]) = _$LocalePolicyJurisdictionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LocalePolicyJurisdictionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LocalePolicyJurisdictionDto> get serializer =>
      _$LocalePolicyJurisdictionDtoSerializer();
}

class _$LocalePolicyJurisdictionDtoSerializer
    implements PrimitiveSerializer<LocalePolicyJurisdictionDto> {
  @override
  final Iterable<Type> types = const [
    LocalePolicyJurisdictionDto,
    _$LocalePolicyJurisdictionDto,
  ];

  @override
  final String wireName = r'LocalePolicyJurisdictionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LocalePolicyJurisdictionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(LocalePolicyJurisdictionDtoStatusEnum),
    );
    if (object.countryCode != null) {
      yield r'country_code';
      yield serializers.serialize(
        object.countryCode,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.matrixVersion != null) {
      yield r'matrix_version';
      yield serializers.serialize(
        object.matrixVersion,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.rightsDeadlinePolicyRef != null) {
      yield r'rights_deadline_policy_ref';
      yield serializers.serialize(
        object.rightsDeadlinePolicyRef,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.retentionPolicyRef != null) {
      yield r'retention_policy_ref';
      yield serializers.serialize(
        object.retentionPolicyRef,
        specifiedType: const FullType.nullable(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    LocalePolicyJurisdictionDto object, {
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
    required LocalePolicyJurisdictionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LocalePolicyJurisdictionDtoStatusEnum,
                    ),
                  )
                  as LocalePolicyJurisdictionDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'country_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.countryCode = valueDes;
          break;
        case r'matrix_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.matrixVersion = valueDes;
          break;
        case r'rights_deadline_policy_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.rightsDeadlinePolicyRef = valueDes;
          break;
        case r'retention_policy_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.retentionPolicyRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LocalePolicyJurisdictionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LocalePolicyJurisdictionDtoBuilder();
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

class LocalePolicyJurisdictionDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'configured')
  static const LocalePolicyJurisdictionDtoStatusEnum configured =
      _$localePolicyJurisdictionDtoStatusEnum_configured;
  @BuiltValueEnumConst(wireName: r'not_configured')
  static const LocalePolicyJurisdictionDtoStatusEnum notConfigured =
      _$localePolicyJurisdictionDtoStatusEnum_notConfigured;

  static Serializer<LocalePolicyJurisdictionDtoStatusEnum> get serializer =>
      _$localePolicyJurisdictionDtoStatusEnumSerializer;

  const LocalePolicyJurisdictionDtoStatusEnum._(String name) : super(name);

  static BuiltSet<LocalePolicyJurisdictionDtoStatusEnum> get values =>
      _$localePolicyJurisdictionDtoStatusEnumValues;
  static LocalePolicyJurisdictionDtoStatusEnum valueOf(String name) =>
      _$localePolicyJurisdictionDtoStatusEnumValueOf(name);
}
