//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/rule_version_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'rule_history_dto.g.dart';

/// RuleHistoryDto
///
/// Properties:
/// * [pagination]
/// * [items]
/// * [before]
@BuiltValue()
abstract class RuleHistoryDto
    implements Built<RuleHistoryDto, RuleHistoryDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  RuleHistoryDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'items')
  BuiltList<RuleVersionDto> get items;

  @BuiltValueField(wireName: r'before')
  num? get before;

  RuleHistoryDto._();

  factory RuleHistoryDto([void updates(RuleHistoryDtoBuilder b)]) =
      _$RuleHistoryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RuleHistoryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RuleHistoryDto> get serializer =>
      _$RuleHistoryDtoSerializer();
}

class _$RuleHistoryDtoSerializer
    implements PrimitiveSerializer<RuleHistoryDto> {
  @override
  final Iterable<Type> types = const [RuleHistoryDto, _$RuleHistoryDto];

  @override
  final String wireName = r'RuleHistoryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RuleHistoryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(RuleHistoryDtoPaginationEnum),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [FullType(RuleVersionDto)]),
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
    RuleHistoryDto object, {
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
    required RuleHistoryDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(RuleHistoryDtoPaginationEnum),
          ) as RuleHistoryDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(RuleVersionDto)]),
          ) as BuiltList<RuleVersionDto>;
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
  RuleHistoryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RuleHistoryDtoBuilder();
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

class RuleHistoryDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const RuleHistoryDtoPaginationEnum LIVE_KEYSET =
      _$ruleHistoryDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<RuleHistoryDtoPaginationEnum> get serializer =>
      _$ruleHistoryDtoPaginationEnumSerializer;

  const RuleHistoryDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<RuleHistoryDtoPaginationEnum> get values =>
      _$ruleHistoryDtoPaginationEnumValues;
  static RuleHistoryDtoPaginationEnum valueOf(String name) =>
      _$ruleHistoryDtoPaginationEnumValueOf(name);
}
