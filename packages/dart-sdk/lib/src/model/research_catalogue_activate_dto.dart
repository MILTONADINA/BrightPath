//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'research_catalogue_activate_dto.g.dart';

/// ResearchCatalogueActivateDto
///
/// Properties:
/// * [family]
/// * [profileVersion]
/// * [reason]
/// * [intentId]
@BuiltValue()
abstract class ResearchCatalogueActivateDto
    implements
        Built<ResearchCatalogueActivateDto,
            ResearchCatalogueActivateDtoBuilder> {
  @BuiltValueField(wireName: r'family')
  ResearchCatalogueActivateDtoFamilyEnum get family;
  // enum familyEnum {  BP-RESEARCH-001,  BP-TVET-COMPETENCY-001,  };

  @BuiltValueField(wireName: r'profile_version')
  String get profileVersion;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  ResearchCatalogueActivateDto._();

  factory ResearchCatalogueActivateDto(
          [void updates(ResearchCatalogueActivateDtoBuilder b)]) =
      _$ResearchCatalogueActivateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ResearchCatalogueActivateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ResearchCatalogueActivateDto> get serializer =>
      _$ResearchCatalogueActivateDtoSerializer();
}

class _$ResearchCatalogueActivateDtoSerializer
    implements PrimitiveSerializer<ResearchCatalogueActivateDto> {
  @override
  final Iterable<Type> types = const [
    ResearchCatalogueActivateDto,
    _$ResearchCatalogueActivateDto
  ];

  @override
  final String wireName = r'ResearchCatalogueActivateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ResearchCatalogueActivateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'family';
    yield serializers.serialize(
      object.family,
      specifiedType: const FullType(ResearchCatalogueActivateDtoFamilyEnum),
    );
    yield r'profile_version';
    yield serializers.serialize(
      object.profileVersion,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ResearchCatalogueActivateDto object, {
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
    required ResearchCatalogueActivateDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'family':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(ResearchCatalogueActivateDtoFamilyEnum),
          ) as ResearchCatalogueActivateDtoFamilyEnum;
          result.family = valueDes;
          break;
        case r'profile_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.profileVersion = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ResearchCatalogueActivateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ResearchCatalogueActivateDtoBuilder();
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

class ResearchCatalogueActivateDtoFamilyEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'BP-RESEARCH-001')
  static const ResearchCatalogueActivateDtoFamilyEnum bPRESEARCH001 =
      _$researchCatalogueActivateDtoFamilyEnum_bPRESEARCH001;
  @BuiltValueEnumConst(wireName: r'BP-TVET-COMPETENCY-001')
  static const ResearchCatalogueActivateDtoFamilyEnum bPTVETCOMPETENCY001 =
      _$researchCatalogueActivateDtoFamilyEnum_bPTVETCOMPETENCY001;

  static Serializer<ResearchCatalogueActivateDtoFamilyEnum> get serializer =>
      _$researchCatalogueActivateDtoFamilyEnumSerializer;

  const ResearchCatalogueActivateDtoFamilyEnum._(String name) : super(name);

  static BuiltSet<ResearchCatalogueActivateDtoFamilyEnum> get values =>
      _$researchCatalogueActivateDtoFamilyEnumValues;
  static ResearchCatalogueActivateDtoFamilyEnum valueOf(String name) =>
      _$researchCatalogueActivateDtoFamilyEnumValueOf(name);
}
