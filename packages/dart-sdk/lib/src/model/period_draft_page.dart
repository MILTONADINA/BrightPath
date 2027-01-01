//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/period_draft_view.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'period_draft_page.g.dart';

/// PeriodDraftPage
///
/// Properties:
/// * [pagination]
/// * [items]
/// * [nextCursor]
@BuiltValue()
abstract class PeriodDraftPage
    implements Built<PeriodDraftPage, PeriodDraftPageBuilder> {
  @BuiltValueField(wireName: r'pagination')
  PeriodDraftPagePaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'items')
  BuiltList<PeriodDraftView> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  PeriodDraftPage._();

  factory PeriodDraftPage([void updates(PeriodDraftPageBuilder b)]) =
      _$PeriodDraftPage;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PeriodDraftPageBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PeriodDraftPage> get serializer =>
      _$PeriodDraftPageSerializer();
}

class _$PeriodDraftPageSerializer
    implements PrimitiveSerializer<PeriodDraftPage> {
  @override
  final Iterable<Type> types = const [PeriodDraftPage, _$PeriodDraftPage];

  @override
  final String wireName = r'PeriodDraftPage';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PeriodDraftPage object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(PeriodDraftPagePaginationEnum),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [FullType(PeriodDraftView)]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    PeriodDraftPage object, {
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
    required PeriodDraftPageBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(PeriodDraftPagePaginationEnum),
          ) as PeriodDraftPagePaginationEnum;
          result.pagination = valueDes;
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(PeriodDraftView)]),
          ) as BuiltList<PeriodDraftView>;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PeriodDraftPage deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PeriodDraftPageBuilder();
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

class PeriodDraftPagePaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const PeriodDraftPagePaginationEnum LIVE_KEYSET =
      _$periodDraftPagePaginationEnum_LIVE_KEYSET;

  static Serializer<PeriodDraftPagePaginationEnum> get serializer =>
      _$periodDraftPagePaginationEnumSerializer;

  const PeriodDraftPagePaginationEnum._(String name) : super(name);

  static BuiltSet<PeriodDraftPagePaginationEnum> get values =>
      _$periodDraftPagePaginationEnumValues;
  static PeriodDraftPagePaginationEnum valueOf(String name) =>
      _$periodDraftPagePaginationEnumValueOf(name);
}
