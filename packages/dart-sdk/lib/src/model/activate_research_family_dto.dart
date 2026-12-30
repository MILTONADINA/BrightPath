//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'activate_research_family_dto.g.dart';

/// ActivateResearchFamilyDto
///
/// Properties:
/// * [organizationId]
/// * [family]
/// * [profileVersion]
@BuiltValue()
abstract class ActivateResearchFamilyDto
    implements
        Built<ActivateResearchFamilyDto, ActivateResearchFamilyDtoBuilder> {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'family')
  ActivateResearchFamilyDtoFamilyEnum get family;
  // enum familyEnum {  BP-RESEARCH-001,  BP-TVET-COMPETENCY-001,  };

  @BuiltValueField(wireName: r'profile_version')
  String get profileVersion;

  ActivateResearchFamilyDto._();

  factory ActivateResearchFamilyDto(
          [void updates(ActivateResearchFamilyDtoBuilder b)]) =
      _$ActivateResearchFamilyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ActivateResearchFamilyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ActivateResearchFamilyDto> get serializer =>
      _$ActivateResearchFamilyDtoSerializer();
}

class _$ActivateResearchFamilyDtoSerializer
    implements PrimitiveSerializer<ActivateResearchFamilyDto> {
  @override
  final Iterable<Type> types = const [
    ActivateResearchFamilyDto,
    _$ActivateResearchFamilyDto
  ];

  @override
  final String wireName = r'ActivateResearchFamilyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ActivateResearchFamilyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'family';
    yield serializers.serialize(
      object.family,
      specifiedType: const FullType(ActivateResearchFamilyDtoFamilyEnum),
    );
    yield r'profile_version';
    yield serializers.serialize(
      object.profileVersion,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ActivateResearchFamilyDto object, {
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
    required ActivateResearchFamilyDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'family':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(ActivateResearchFamilyDtoFamilyEnum),
          ) as ActivateResearchFamilyDtoFamilyEnum;
          result.family = valueDes;
          break;
        case r'profile_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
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
  ActivateResearchFamilyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ActivateResearchFamilyDtoBuilder();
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

class ActivateResearchFamilyDtoFamilyEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'BP-RESEARCH-001')
  static const ActivateResearchFamilyDtoFamilyEnum bPRESEARCH001 =
      _$activateResearchFamilyDtoFamilyEnum_bPRESEARCH001;
  @BuiltValueEnumConst(wireName: r'BP-TVET-COMPETENCY-001')
  static const ActivateResearchFamilyDtoFamilyEnum bPTVETCOMPETENCY001 =
      _$activateResearchFamilyDtoFamilyEnum_bPTVETCOMPETENCY001;

  static Serializer<ActivateResearchFamilyDtoFamilyEnum> get serializer =>
      _$activateResearchFamilyDtoFamilyEnumSerializer;

  const ActivateResearchFamilyDtoFamilyEnum._(String name) : super(name);

  static BuiltSet<ActivateResearchFamilyDtoFamilyEnum> get values =>
      _$activateResearchFamilyDtoFamilyEnumValues;
  static ActivateResearchFamilyDtoFamilyEnum valueOf(String name) =>
      _$activateResearchFamilyDtoFamilyEnumValueOf(name);
}
