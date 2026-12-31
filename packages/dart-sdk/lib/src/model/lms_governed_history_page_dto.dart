//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/lms_governed_record_view_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_governed_history_page_dto.g.dart';

/// LmsGovernedHistoryPageDto
///
/// Properties:
/// * [pagination]
/// * [items]
/// * [nextAfter]
@BuiltValue()
abstract class LmsGovernedHistoryPageDto
    implements
        Built<LmsGovernedHistoryPageDto, LmsGovernedHistoryPageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  LmsGovernedHistoryPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'items')
  BuiltList<LmsGovernedRecordViewDto> get items;

  @BuiltValueField(wireName: r'nextAfter')
  num? get nextAfter;

  LmsGovernedHistoryPageDto._();

  factory LmsGovernedHistoryPageDto(
          [void updates(LmsGovernedHistoryPageDtoBuilder b)]) =
      _$LmsGovernedHistoryPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsGovernedHistoryPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsGovernedHistoryPageDto> get serializer =>
      _$LmsGovernedHistoryPageDtoSerializer();
}

class _$LmsGovernedHistoryPageDtoSerializer
    implements PrimitiveSerializer<LmsGovernedHistoryPageDto> {
  @override
  final Iterable<Type> types = const [
    LmsGovernedHistoryPageDto,
    _$LmsGovernedHistoryPageDto
  ];

  @override
  final String wireName = r'LmsGovernedHistoryPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsGovernedHistoryPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(LmsGovernedHistoryPageDtoPaginationEnum),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType:
          const FullType(BuiltList, [FullType(LmsGovernedRecordViewDto)]),
    );
    yield r'nextAfter';
    yield object.nextAfter == null
        ? null
        : serializers.serialize(
            object.nextAfter,
            specifiedType: const FullType.nullable(num),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsGovernedHistoryPageDto object, {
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
    required LmsGovernedHistoryPageDtoBuilder result,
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
                const FullType(LmsGovernedHistoryPageDtoPaginationEnum),
          ) as LmsGovernedHistoryPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(LmsGovernedRecordViewDto)]),
          ) as BuiltList<LmsGovernedRecordViewDto>;
          result.items.replace(valueDes);
          break;
        case r'nextAfter':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(num),
          ) as num?;
          if (valueDes == null) continue;
          result.nextAfter = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsGovernedHistoryPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsGovernedHistoryPageDtoBuilder();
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

class LmsGovernedHistoryPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const LmsGovernedHistoryPageDtoPaginationEnum LIVE_KEYSET =
      _$lmsGovernedHistoryPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<LmsGovernedHistoryPageDtoPaginationEnum> get serializer =>
      _$lmsGovernedHistoryPageDtoPaginationEnumSerializer;

  const LmsGovernedHistoryPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<LmsGovernedHistoryPageDtoPaginationEnum> get values =>
      _$lmsGovernedHistoryPageDtoPaginationEnumValues;
  static LmsGovernedHistoryPageDtoPaginationEnum valueOf(String name) =>
      _$lmsGovernedHistoryPageDtoPaginationEnumValueOf(name);
}
