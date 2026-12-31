//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'research_catalogue_activation_dto.g.dart';

/// ResearchCatalogueActivationDto
///
/// Properties:
/// * [id]
/// * [family]
/// * [profileVersion]
/// * [activatedAt]
/// * [activatedBy]
/// * [reason]
/// * [revokedAt]
/// * [revokedBy]
/// * [revokeReason]
/// * [live] - False once revoked
@BuiltValue()
abstract class ResearchCatalogueActivationDto
    implements
        Built<ResearchCatalogueActivationDto,
            ResearchCatalogueActivationDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'family')
  ResearchCatalogueActivationDtoFamilyEnum get family;
  // enum familyEnum {  BP-RESEARCH-001,  BP-TVET-COMPETENCY-001,  };

  @BuiltValueField(wireName: r'profile_version')
  String get profileVersion;

  @BuiltValueField(wireName: r'activated_at')
  DateTime get activatedAt;

  @BuiltValueField(wireName: r'activated_by')
  String? get activatedBy;

  @BuiltValueField(wireName: r'reason')
  String? get reason;

  @BuiltValueField(wireName: r'revoked_at')
  DateTime? get revokedAt;

  @BuiltValueField(wireName: r'revoked_by')
  String? get revokedBy;

  @BuiltValueField(wireName: r'revoke_reason')
  String? get revokeReason;

  /// False once revoked
  @BuiltValueField(wireName: r'live')
  bool get live;

  ResearchCatalogueActivationDto._();

  factory ResearchCatalogueActivationDto(
          [void updates(ResearchCatalogueActivationDtoBuilder b)]) =
      _$ResearchCatalogueActivationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ResearchCatalogueActivationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ResearchCatalogueActivationDto> get serializer =>
      _$ResearchCatalogueActivationDtoSerializer();
}

class _$ResearchCatalogueActivationDtoSerializer
    implements PrimitiveSerializer<ResearchCatalogueActivationDto> {
  @override
  final Iterable<Type> types = const [
    ResearchCatalogueActivationDto,
    _$ResearchCatalogueActivationDto
  ];

  @override
  final String wireName = r'ResearchCatalogueActivationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ResearchCatalogueActivationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'family';
    yield serializers.serialize(
      object.family,
      specifiedType: const FullType(ResearchCatalogueActivationDtoFamilyEnum),
    );
    yield r'profile_version';
    yield serializers.serialize(
      object.profileVersion,
      specifiedType: const FullType(String),
    );
    yield r'activated_at';
    yield serializers.serialize(
      object.activatedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'activated_by';
    yield object.activatedBy == null
        ? null
        : serializers.serialize(
            object.activatedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'reason';
    yield object.reason == null
        ? null
        : serializers.serialize(
            object.reason,
            specifiedType: const FullType.nullable(String),
          );
    yield r'revoked_at';
    yield object.revokedAt == null
        ? null
        : serializers.serialize(
            object.revokedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'revoked_by';
    yield object.revokedBy == null
        ? null
        : serializers.serialize(
            object.revokedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'revoke_reason';
    yield object.revokeReason == null
        ? null
        : serializers.serialize(
            object.revokeReason,
            specifiedType: const FullType.nullable(String),
          );
    yield r'live';
    yield serializers.serialize(
      object.live,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ResearchCatalogueActivationDto object, {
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
    required ResearchCatalogueActivationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'family':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(ResearchCatalogueActivationDtoFamilyEnum),
          ) as ResearchCatalogueActivationDtoFamilyEnum;
          result.family = valueDes;
          break;
        case r'profile_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.profileVersion = valueDes;
          break;
        case r'activated_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.activatedAt = valueDes;
          break;
        case r'activated_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.activatedBy = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.reason = valueDes;
          break;
        case r'revoked_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.revokedAt = valueDes;
          break;
        case r'revoked_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.revokedBy = valueDes;
          break;
        case r'revoke_reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.revokeReason = valueDes;
          break;
        case r'live':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.live = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ResearchCatalogueActivationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ResearchCatalogueActivationDtoBuilder();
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

class ResearchCatalogueActivationDtoFamilyEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'BP-RESEARCH-001')
  static const ResearchCatalogueActivationDtoFamilyEnum bPRESEARCH001 =
      _$researchCatalogueActivationDtoFamilyEnum_bPRESEARCH001;
  @BuiltValueEnumConst(wireName: r'BP-TVET-COMPETENCY-001')
  static const ResearchCatalogueActivationDtoFamilyEnum bPTVETCOMPETENCY001 =
      _$researchCatalogueActivationDtoFamilyEnum_bPTVETCOMPETENCY001;

  static Serializer<ResearchCatalogueActivationDtoFamilyEnum> get serializer =>
      _$researchCatalogueActivationDtoFamilyEnumSerializer;

  const ResearchCatalogueActivationDtoFamilyEnum._(String name) : super(name);

  static BuiltSet<ResearchCatalogueActivationDtoFamilyEnum> get values =>
      _$researchCatalogueActivationDtoFamilyEnumValues;
  static ResearchCatalogueActivationDtoFamilyEnum valueOf(String name) =>
      _$researchCatalogueActivationDtoFamilyEnumValueOf(name);
}
