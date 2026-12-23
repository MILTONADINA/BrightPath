//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/entry_procedure_version_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'entry_procedure_version_page.g.dart';

/// EntryProcedureVersionPage
///
/// Properties:
/// * [hasMore]
/// * [nextCursor]
/// * [pagination]
/// * [data]
@BuiltValue()
abstract class EntryProcedureVersionPage
    implements
        Built<EntryProcedureVersionPage, EntryProcedureVersionPageBuilder> {
  @BuiltValueField(wireName: r'has_more')
  bool get hasMore;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'pagination')
  EntryProcedureVersionPagePaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<EntryProcedureVersionView> get data;

  EntryProcedureVersionPage._();

  factory EntryProcedureVersionPage(
          [void updates(EntryProcedureVersionPageBuilder b)]) =
      _$EntryProcedureVersionPage;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EntryProcedureVersionPageBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EntryProcedureVersionPage> get serializer =>
      _$EntryProcedureVersionPageSerializer();
}

class _$EntryProcedureVersionPageSerializer
    implements PrimitiveSerializer<EntryProcedureVersionPage> {
  @override
  final Iterable<Type> types = const [
    EntryProcedureVersionPage,
    _$EntryProcedureVersionPage
  ];

  @override
  final String wireName = r'EntryProcedureVersionPage';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EntryProcedureVersionPage object, {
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
      specifiedType: const FullType(EntryProcedureVersionPagePaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(EntryProcedureVersionView)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EntryProcedureVersionPage object, {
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
    required EntryProcedureVersionPageBuilder result,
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
                const FullType(EntryProcedureVersionPagePaginationEnum),
          ) as EntryProcedureVersionPagePaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(EntryProcedureVersionView)]),
          ) as BuiltList<EntryProcedureVersionView>;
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
  EntryProcedureVersionPage deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EntryProcedureVersionPageBuilder();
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

class EntryProcedureVersionPagePaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const EntryProcedureVersionPagePaginationEnum LIVE_KEYSET =
      _$entryProcedureVersionPagePaginationEnum_LIVE_KEYSET;

  static Serializer<EntryProcedureVersionPagePaginationEnum> get serializer =>
      _$entryProcedureVersionPagePaginationEnumSerializer;

  const EntryProcedureVersionPagePaginationEnum._(String name) : super(name);

  static BuiltSet<EntryProcedureVersionPagePaginationEnum> get values =>
      _$entryProcedureVersionPagePaginationEnumValues;
  static EntryProcedureVersionPagePaginationEnum valueOf(String name) =>
      _$entryProcedureVersionPagePaginationEnumValueOf(name);
}
