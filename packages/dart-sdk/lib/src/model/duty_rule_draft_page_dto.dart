//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/duty_rule_draft_item_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'duty_rule_draft_page_dto.g.dart';

/// DutyRuleDraftPageDto
///
/// Properties:
/// * [currentVersion] - The newest published version of this scope
/// * [items]
/// * [nextCursor]
/// * [pagination]
@BuiltValue()
abstract class DutyRuleDraftPageDto
    implements Built<DutyRuleDraftPageDto, DutyRuleDraftPageDtoBuilder> {
  /// The newest published version of this scope
  @BuiltValueField(wireName: r'current_version')
  num get currentVersion;

  @BuiltValueField(wireName: r'items')
  BuiltList<DutyRuleDraftItemDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'pagination')
  DutyRuleDraftPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  DutyRuleDraftPageDto._();

  factory DutyRuleDraftPageDto([void updates(DutyRuleDraftPageDtoBuilder b)]) =
      _$DutyRuleDraftPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DutyRuleDraftPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DutyRuleDraftPageDto> get serializer =>
      _$DutyRuleDraftPageDtoSerializer();
}

class _$DutyRuleDraftPageDtoSerializer
    implements PrimitiveSerializer<DutyRuleDraftPageDto> {
  @override
  final Iterable<Type> types = const [
    DutyRuleDraftPageDto,
    _$DutyRuleDraftPageDto
  ];

  @override
  final String wireName = r'DutyRuleDraftPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DutyRuleDraftPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'current_version';
    yield serializers.serialize(
      object.currentVersion,
      specifiedType: const FullType(num),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType:
          const FullType(BuiltList, [FullType(DutyRuleDraftItemDto)]),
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
      specifiedType: const FullType(DutyRuleDraftPageDtoPaginationEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DutyRuleDraftPageDto object, {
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
    required DutyRuleDraftPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'current_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.currentVersion = valueDes;
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(DutyRuleDraftItemDto)]),
          ) as BuiltList<DutyRuleDraftItemDto>;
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
            specifiedType: const FullType(DutyRuleDraftPageDtoPaginationEnum),
          ) as DutyRuleDraftPageDtoPaginationEnum;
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
  DutyRuleDraftPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DutyRuleDraftPageDtoBuilder();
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

class DutyRuleDraftPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const DutyRuleDraftPageDtoPaginationEnum LIVE_KEYSET =
      _$dutyRuleDraftPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<DutyRuleDraftPageDtoPaginationEnum> get serializer =>
      _$dutyRuleDraftPageDtoPaginationEnumSerializer;

  const DutyRuleDraftPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<DutyRuleDraftPageDtoPaginationEnum> get values =>
      _$dutyRuleDraftPageDtoPaginationEnumValues;
  static DutyRuleDraftPageDtoPaginationEnum valueOf(String name) =>
      _$dutyRuleDraftPageDtoPaginationEnumValueOf(name);
}
