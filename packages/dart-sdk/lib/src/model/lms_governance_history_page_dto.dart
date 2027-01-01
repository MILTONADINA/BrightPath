//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/lms_governance_version_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_governance_history_page_dto.g.dart';

/// LmsGovernanceHistoryPageDto
///
/// Properties:
/// * [pagination]
/// * [items]
/// * [before]
@BuiltValue()
abstract class LmsGovernanceHistoryPageDto
    implements
        Built<LmsGovernanceHistoryPageDto, LmsGovernanceHistoryPageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  LmsGovernanceHistoryPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'items')
  BuiltList<LmsGovernanceVersionDto> get items;

  @BuiltValueField(wireName: r'before')
  num? get before;

  LmsGovernanceHistoryPageDto._();

  factory LmsGovernanceHistoryPageDto(
          [void updates(LmsGovernanceHistoryPageDtoBuilder b)]) =
      _$LmsGovernanceHistoryPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsGovernanceHistoryPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsGovernanceHistoryPageDto> get serializer =>
      _$LmsGovernanceHistoryPageDtoSerializer();
}

class _$LmsGovernanceHistoryPageDtoSerializer
    implements PrimitiveSerializer<LmsGovernanceHistoryPageDto> {
  @override
  final Iterable<Type> types = const [
    LmsGovernanceHistoryPageDto,
    _$LmsGovernanceHistoryPageDto
  ];

  @override
  final String wireName = r'LmsGovernanceHistoryPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsGovernanceHistoryPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(LmsGovernanceHistoryPageDtoPaginationEnum),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType:
          const FullType(BuiltList, [FullType(LmsGovernanceVersionDto)]),
    );
    if (object.before != null) {
      yield r'before';
      yield serializers.serialize(
        object.before,
        specifiedType: const FullType(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsGovernanceHistoryPageDto object, {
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
    required LmsGovernanceHistoryPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(LmsGovernanceHistoryPageDtoPaginationEnum),
          ) as LmsGovernanceHistoryPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(LmsGovernanceVersionDto)]),
          ) as BuiltList<LmsGovernanceVersionDto>;
          result.items.replace(valueDes);
          break;
        case r'before':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.before = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsGovernanceHistoryPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsGovernanceHistoryPageDtoBuilder();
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

class LmsGovernanceHistoryPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const LmsGovernanceHistoryPageDtoPaginationEnum LIVE_KEYSET =
      _$lmsGovernanceHistoryPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<LmsGovernanceHistoryPageDtoPaginationEnum> get serializer =>
      _$lmsGovernanceHistoryPageDtoPaginationEnumSerializer;

  const LmsGovernanceHistoryPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<LmsGovernanceHistoryPageDtoPaginationEnum> get values =>
      _$lmsGovernanceHistoryPageDtoPaginationEnumValues;
  static LmsGovernanceHistoryPageDtoPaginationEnum valueOf(String name) =>
      _$lmsGovernanceHistoryPageDtoPaginationEnumValueOf(name);
}
