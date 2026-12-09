//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'research_authority_family_dto.g.dart';

/// ResearchAuthorityFamilyDto
///
/// Properties:
/// * [family]
/// * [status]
/// * [active] - True only by an explicit profile activation
@BuiltValue()
abstract class ResearchAuthorityFamilyDto
    implements
        Built<ResearchAuthorityFamilyDto, ResearchAuthorityFamilyDtoBuilder> {
  @BuiltValueField(wireName: r'family')
  ResearchAuthorityFamilyDtoFamilyEnum get family;
  // enum familyEnum {  BP-RESEARCH-001,  BP-TVET-COMPETENCY-001,  };

  @BuiltValueField(wireName: r'status')
  String get status;

  /// True only by an explicit profile activation
  @BuiltValueField(wireName: r'active')
  bool get active;

  ResearchAuthorityFamilyDto._();

  factory ResearchAuthorityFamilyDto([
    void updates(ResearchAuthorityFamilyDtoBuilder b),
  ]) = _$ResearchAuthorityFamilyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ResearchAuthorityFamilyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ResearchAuthorityFamilyDto> get serializer =>
      _$ResearchAuthorityFamilyDtoSerializer();
}

class _$ResearchAuthorityFamilyDtoSerializer
    implements PrimitiveSerializer<ResearchAuthorityFamilyDto> {
  @override
  final Iterable<Type> types = const [
    ResearchAuthorityFamilyDto,
    _$ResearchAuthorityFamilyDto,
  ];

  @override
  final String wireName = r'ResearchAuthorityFamilyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ResearchAuthorityFamilyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'family';
    yield serializers.serialize(
      object.family,
      specifiedType: const FullType(ResearchAuthorityFamilyDtoFamilyEnum),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(String),
    );
    yield r'active';
    yield serializers.serialize(
      object.active,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ResearchAuthorityFamilyDto object, {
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
    required ResearchAuthorityFamilyDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'family':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ResearchAuthorityFamilyDtoFamilyEnum,
                    ),
                  )
                  as ResearchAuthorityFamilyDtoFamilyEnum;
          result.family = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.status = valueDes;
          break;
        case r'active':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.active = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ResearchAuthorityFamilyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ResearchAuthorityFamilyDtoBuilder();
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

class ResearchAuthorityFamilyDtoFamilyEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'BP-RESEARCH-001')
  static const ResearchAuthorityFamilyDtoFamilyEnum bPRESEARCH001 =
      _$researchAuthorityFamilyDtoFamilyEnum_bPRESEARCH001;
  @BuiltValueEnumConst(wireName: r'BP-TVET-COMPETENCY-001')
  static const ResearchAuthorityFamilyDtoFamilyEnum bPTVETCOMPETENCY001 =
      _$researchAuthorityFamilyDtoFamilyEnum_bPTVETCOMPETENCY001;

  static Serializer<ResearchAuthorityFamilyDtoFamilyEnum> get serializer =>
      _$researchAuthorityFamilyDtoFamilyEnumSerializer;

  const ResearchAuthorityFamilyDtoFamilyEnum._(String name) : super(name);

  static BuiltSet<ResearchAuthorityFamilyDtoFamilyEnum> get values =>
      _$researchAuthorityFamilyDtoFamilyEnumValues;
  static ResearchAuthorityFamilyDtoFamilyEnum valueOf(String name) =>
      _$researchAuthorityFamilyDtoFamilyEnumValueOf(name);
}
