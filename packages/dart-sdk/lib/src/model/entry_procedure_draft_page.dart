//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/entry_procedure_draft_view.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'entry_procedure_draft_page.g.dart';

/// EntryProcedureDraftPage
///
/// Properties:
/// * [hasMore]
/// * [nextCursor]
/// * [pagination]
/// * [data]
@BuiltValue()
abstract class EntryProcedureDraftPage
    implements Built<EntryProcedureDraftPage, EntryProcedureDraftPageBuilder> {
  @BuiltValueField(wireName: r'has_more')
  bool get hasMore;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'pagination')
  EntryProcedureDraftPagePaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<EntryProcedureDraftView> get data;

  EntryProcedureDraftPage._();

  factory EntryProcedureDraftPage(
          [void updates(EntryProcedureDraftPageBuilder b)]) =
      _$EntryProcedureDraftPage;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EntryProcedureDraftPageBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EntryProcedureDraftPage> get serializer =>
      _$EntryProcedureDraftPageSerializer();
}

class _$EntryProcedureDraftPageSerializer
    implements PrimitiveSerializer<EntryProcedureDraftPage> {
  @override
  final Iterable<Type> types = const [
    EntryProcedureDraftPage,
    _$EntryProcedureDraftPage
  ];

  @override
  final String wireName = r'EntryProcedureDraftPage';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EntryProcedureDraftPage object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'has_more';
    yield serializers.serialize(
      object.hasMore,
      specifiedType: const FullType(bool),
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
      specifiedType: const FullType(EntryProcedureDraftPagePaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(EntryProcedureDraftView)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EntryProcedureDraftPage object, {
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
    required EntryProcedureDraftPageBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'has_more':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.hasMore = valueDes;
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
                const FullType(EntryProcedureDraftPagePaginationEnum),
          ) as EntryProcedureDraftPagePaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(EntryProcedureDraftView)]),
          ) as BuiltList<EntryProcedureDraftView>;
          result.data.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EntryProcedureDraftPage deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EntryProcedureDraftPageBuilder();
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

class EntryProcedureDraftPagePaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const EntryProcedureDraftPagePaginationEnum LIVE_KEYSET =
      _$entryProcedureDraftPagePaginationEnum_LIVE_KEYSET;

  static Serializer<EntryProcedureDraftPagePaginationEnum> get serializer =>
      _$entryProcedureDraftPagePaginationEnumSerializer;

  const EntryProcedureDraftPagePaginationEnum._(String name) : super(name);

  static BuiltSet<EntryProcedureDraftPagePaginationEnum> get values =>
      _$entryProcedureDraftPagePaginationEnumValues;
  static EntryProcedureDraftPagePaginationEnum valueOf(String name) =>
      _$entryProcedureDraftPagePaginationEnumValueOf(name);
}
