//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/institution_rules_regulator_version_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_rules_regulator_page_dto.g.dart';

/// InstitutionRulesRegulatorPageDto
///
/// Properties:
/// * [items]
/// * [nextCursor]
/// * [pagination]
@BuiltValue()
abstract class InstitutionRulesRegulatorPageDto
    implements
        Built<InstitutionRulesRegulatorPageDto,
            InstitutionRulesRegulatorPageDtoBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<InstitutionRulesRegulatorVersionResponseDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'pagination')
  InstitutionRulesRegulatorPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  InstitutionRulesRegulatorPageDto._();

  factory InstitutionRulesRegulatorPageDto(
          [void updates(InstitutionRulesRegulatorPageDtoBuilder b)]) =
      _$InstitutionRulesRegulatorPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionRulesRegulatorPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionRulesRegulatorPageDto> get serializer =>
      _$InstitutionRulesRegulatorPageDtoSerializer();
}

class _$InstitutionRulesRegulatorPageDtoSerializer
    implements PrimitiveSerializer<InstitutionRulesRegulatorPageDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionRulesRegulatorPageDto,
    _$InstitutionRulesRegulatorPageDto
  ];

  @override
  final String wireName = r'InstitutionRulesRegulatorPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionRulesRegulatorPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(
          BuiltList, [FullType(InstitutionRulesRegulatorVersionResponseDto)]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType:
          const FullType(InstitutionRulesRegulatorPageDtoPaginationEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionRulesRegulatorPageDto object, {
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
    required InstitutionRulesRegulatorPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList,
                [FullType(InstitutionRulesRegulatorVersionResponseDto)]),
          ) as BuiltList<InstitutionRulesRegulatorVersionResponseDto>;
          result.items.replace(valueDes);
          break;
        case r'next_cursor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(InstitutionRulesRegulatorPageDtoPaginationEnum),
          ) as InstitutionRulesRegulatorPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionRulesRegulatorPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionRulesRegulatorPageDtoBuilder();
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

class InstitutionRulesRegulatorPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const InstitutionRulesRegulatorPageDtoPaginationEnum LIVE_KEYSET =
      _$institutionRulesRegulatorPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<InstitutionRulesRegulatorPageDtoPaginationEnum>
      get serializer =>
          _$institutionRulesRegulatorPageDtoPaginationEnumSerializer;

  const InstitutionRulesRegulatorPageDtoPaginationEnum._(String name)
      : super(name);

  static BuiltSet<InstitutionRulesRegulatorPageDtoPaginationEnum> get values =>
      _$institutionRulesRegulatorPageDtoPaginationEnumValues;
  static InstitutionRulesRegulatorPageDtoPaginationEnum valueOf(String name) =>
      _$institutionRulesRegulatorPageDtoPaginationEnumValueOf(name);
}
