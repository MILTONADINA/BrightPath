//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'research_catalogue_choice_dto.g.dart';

/// ResearchCatalogueChoiceDto
///
/// Properties:
/// * [family]
/// * [profileVersion]
@BuiltValue()
abstract class ResearchCatalogueChoiceDto
    implements
        Built<ResearchCatalogueChoiceDto, ResearchCatalogueChoiceDtoBuilder> {
  @BuiltValueField(wireName: r'family')
  ResearchCatalogueChoiceDtoFamilyEnum get family;
  // enum familyEnum {  BP-RESEARCH-001,  BP-TVET-COMPETENCY-001,  };

  @BuiltValueField(wireName: r'profile_version')
  String? get profileVersion;

  ResearchCatalogueChoiceDto._();

  factory ResearchCatalogueChoiceDto(
          [void updates(ResearchCatalogueChoiceDtoBuilder b)]) =
      _$ResearchCatalogueChoiceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ResearchCatalogueChoiceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ResearchCatalogueChoiceDto> get serializer =>
      _$ResearchCatalogueChoiceDtoSerializer();
}

class _$ResearchCatalogueChoiceDtoSerializer
    implements PrimitiveSerializer<ResearchCatalogueChoiceDto> {
  @override
  final Iterable<Type> types = const [
    ResearchCatalogueChoiceDto,
    _$ResearchCatalogueChoiceDto
  ];

  @override
  final String wireName = r'ResearchCatalogueChoiceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ResearchCatalogueChoiceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'family';
    yield serializers.serialize(
      object.family,
      specifiedType: const FullType(ResearchCatalogueChoiceDtoFamilyEnum),
    );
    yield r'profile_version';
    yield object.profileVersion == null
        ? null
        : serializers.serialize(
            object.profileVersion,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    ResearchCatalogueChoiceDto object, {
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
    required ResearchCatalogueChoiceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'family':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(ResearchCatalogueChoiceDtoFamilyEnum),
          ) as ResearchCatalogueChoiceDtoFamilyEnum;
          result.family = valueDes;
          break;
        case r'profile_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.profileVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ResearchCatalogueChoiceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ResearchCatalogueChoiceDtoBuilder();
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

class ResearchCatalogueChoiceDtoFamilyEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'BP-RESEARCH-001')
  static const ResearchCatalogueChoiceDtoFamilyEnum bPRESEARCH001 =
      _$researchCatalogueChoiceDtoFamilyEnum_bPRESEARCH001;
  @BuiltValueEnumConst(wireName: r'BP-TVET-COMPETENCY-001')
  static const ResearchCatalogueChoiceDtoFamilyEnum bPTVETCOMPETENCY001 =
      _$researchCatalogueChoiceDtoFamilyEnum_bPTVETCOMPETENCY001;

  static Serializer<ResearchCatalogueChoiceDtoFamilyEnum> get serializer =>
      _$researchCatalogueChoiceDtoFamilyEnumSerializer;

  const ResearchCatalogueChoiceDtoFamilyEnum._(String name) : super(name);

  static BuiltSet<ResearchCatalogueChoiceDtoFamilyEnum> get values =>
      _$researchCatalogueChoiceDtoFamilyEnumValues;
  static ResearchCatalogueChoiceDtoFamilyEnum valueOf(String name) =>
      _$researchCatalogueChoiceDtoFamilyEnumValueOf(name);
}
