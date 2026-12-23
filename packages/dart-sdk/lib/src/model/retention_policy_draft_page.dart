//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/retention_policy_draft_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'retention_policy_draft_page.g.dart';

/// RetentionPolicyDraftPage
///
/// Properties:
/// * [hasMore]
/// * [nextCursor]
/// * [pagination]
/// * [data]
@BuiltValue()
abstract class RetentionPolicyDraftPage
    implements
        Built<RetentionPolicyDraftPage, RetentionPolicyDraftPageBuilder> {
  @BuiltValueField(wireName: r'has_more')
  bool get hasMore;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'pagination')
  RetentionPolicyDraftPagePaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<RetentionPolicyDraftView> get data;

  RetentionPolicyDraftPage._();

  factory RetentionPolicyDraftPage(
          [void updates(RetentionPolicyDraftPageBuilder b)]) =
      _$RetentionPolicyDraftPage;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RetentionPolicyDraftPageBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RetentionPolicyDraftPage> get serializer =>
      _$RetentionPolicyDraftPageSerializer();
}

class _$RetentionPolicyDraftPageSerializer
    implements PrimitiveSerializer<RetentionPolicyDraftPage> {
  @override
  final Iterable<Type> types = const [
    RetentionPolicyDraftPage,
    _$RetentionPolicyDraftPage
  ];

  @override
  final String wireName = r'RetentionPolicyDraftPage';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RetentionPolicyDraftPage object, {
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
      specifiedType: const FullType(RetentionPolicyDraftPagePaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(RetentionPolicyDraftView)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RetentionPolicyDraftPage object, {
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
    required RetentionPolicyDraftPageBuilder result,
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
                const FullType(RetentionPolicyDraftPagePaginationEnum),
          ) as RetentionPolicyDraftPagePaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(RetentionPolicyDraftView)]),
          ) as BuiltList<RetentionPolicyDraftView>;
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
  RetentionPolicyDraftPage deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RetentionPolicyDraftPageBuilder();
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

class RetentionPolicyDraftPagePaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const RetentionPolicyDraftPagePaginationEnum LIVE_KEYSET =
      _$retentionPolicyDraftPagePaginationEnum_LIVE_KEYSET;

  static Serializer<RetentionPolicyDraftPagePaginationEnum> get serializer =>
      _$retentionPolicyDraftPagePaginationEnumSerializer;

  const RetentionPolicyDraftPagePaginationEnum._(String name) : super(name);

  static BuiltSet<RetentionPolicyDraftPagePaginationEnum> get values =>
      _$retentionPolicyDraftPagePaginationEnumValues;
  static RetentionPolicyDraftPagePaginationEnum valueOf(String name) =>
      _$retentionPolicyDraftPagePaginationEnumValueOf(name);
}
